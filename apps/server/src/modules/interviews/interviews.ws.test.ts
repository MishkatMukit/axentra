import RedisMock from "ioredis-mock";
import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { WebSocket } from "ws";
import { createApp } from "../../app.js";
import { prisma } from "../../config/prisma.js";
import { voiceSession } from "../../infrastructure/ai/index.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";
import { attachInterviewWs } from "./interviews.ws.js";

vi.mock("../../config/redis.js", () => ({ redis: new RedisMock() }));
vi.mock("../../shared/event-bus.js", () => ({ publish: vi.fn() }));
vi.mock("../../infrastructure/ai/index.js", () => ({
  llm: { generateStructured: vi.fn() },
  voiceSession: { provider: "GEMINI_LIVE", mintEphemeralSession: vi.fn() },
}));

const connectWs = (url: string) =>
  new Promise<WebSocket>((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.once("open", () => resolve(ws));
    ws.once("error", reject);
  });

const nextJson = (ws: WebSocket) =>
  new Promise<Record<string, unknown>>((resolve) => {
    ws.once("message", (buf) => resolve(JSON.parse(buf.toString("utf8")) as Record<string, unknown>));
  });

describe.skipIf(!process.env.TEST_DATABASE_URL)("interview WebSocket (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  let server: Server;
  let port: number;
  let token: string;

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `${prefix}@axentra.test`, profile: { create: { fullName: "WS" } } } });
    token = await signAccessToken(user.id);
    server = createServer(app);
    attachInterviewWs(server);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("deduplicates turn.finalized upserts, emits time_warning at 80%, and blocks ticket reuse", async () => {
    vi.mocked(voiceSession.mintEphemeralSession).mockResolvedValue({
      provider: "GEMINI_LIVE",
      model: "gemini-4-live",
      ephemeralToken: "auth_tokens/ws_test",
      expiresAt: "2030-01-01T00:00:00.000Z",
      voiceName: "Puck",
    });

    const created = await request(app)
      .post("/api/v1/interviews")
      .set("Authorization", `Bearer ${token}`)
      .set("Idempotency-Key", randomUUID())
      .send({ mode: "GENERIC", targetDurationSec: 600 });
    expect(created.status).toBe(201);
    const { interview, wsTicket } = created.body.data as { interview: { id: string }; wsTicket: string };

    const wsUrl = `ws://127.0.0.1:${port}/ws/interviews/${interview.id}?ticket=${encodeURIComponent(wsTicket)}`;
    const ws = await connectWs(wsUrl);

    // Reusing the same single-use ticket fails handshake
    await expect(connectWs(wsUrl)).rejects.toThrow();

    ws.send(JSON.stringify({ type: "session.started", clientTimestamp: new Date().toISOString() }));

    const turnMsg = {
      type: "turn.finalized",
      sequenceNumber: 1,
      speaker: "CANDIDATE",
      transcriptText: "We partition Kafka topics by tenant ID.",
      startedOffsetMs: 1500,
      endedOffsetMs: 5200,
    };

    const ack1 = nextJson(ws);
    ws.send(JSON.stringify(turnMsg));
    expect(await ack1).toEqual({ type: "turn.acked", sequenceNumber: 1 });

    // Duplicate sequenceNumber upserts without creating a second row
    const ack2 = nextJson(ws);
    ws.send(JSON.stringify({ ...turnMsg, transcriptText: "We partition Kafka topics by tenant ID for ordering." }));
    expect(await ack2).toEqual({ type: "turn.acked", sequenceNumber: 1 });

    // 80% of 600s = 480s -> emits session.time_warning once
    const warning = nextJson(ws);
    ws.send(JSON.stringify({ type: "session.heartbeat", elapsedSeconds: 480 }));
    expect(await warning).toEqual({ type: "session.time_warning", remainingSeconds: 120 });

    const turns = await prisma.interviewTurn.findMany({ where: { interviewId: interview.id } });
    expect(turns).toHaveLength(1);
    expect(turns[0]?.transcriptText).toBe("We partition Kafka topics by tenant ID for ordering.");

    const liveRow = await prisma.mockInterview.findUniqueOrThrow({ where: { id: interview.id } });
    expect(liveRow.state).toBe("LIVE");
    expect(liveRow.durationSeconds).toBeGreaterThanOrEqual(480);

    ws.close();
  });
});
