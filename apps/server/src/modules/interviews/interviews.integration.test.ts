import RedisMock from "ioredis-mock";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { logger } from "../../config/logger.js";
import { prisma } from "../../config/prisma.js";
import { llm, voiceSession } from "../../infrastructure/ai/index.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";
import { publish } from "../../shared/event-bus.js";
import { interviewsJobs } from "./interviews.jobs.js";
import { consumeWsTicket } from "./wsTicket.js";

vi.mock("../../config/redis.js", () => ({ redis: new RedisMock() }));
vi.mock("../../shared/event-bus.js", () => ({ publish: vi.fn() }));
vi.mock("../../infrastructure/ai/index.js", () => ({
  llm: { generateStructured: vi.fn() },
  voiceSession: { provider: "GEMINI_LIVE", mintEphemeralSession: vi.fn() },
}));

describe.skipIf(!process.env.TEST_DATABASE_URL)("interviews provision (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  let aliceId: string;
  let aliceToken: string;
  let bobToken: string;

  const authAs = (token: string) => ({
    get: (path: string) => request(app).get(`/api/v1${path}`).set("Authorization", `Bearer ${token}`),
    post: (path: string, body: object, idem = randomUUID()) =>
      request(app).post(`/api/v1${path}`).set("Authorization", `Bearer ${token}`).set("Idempotency-Key", idem).send(body),
  });

  beforeAll(async () => {
    const alice = await prisma.user.create({ data: { email: `${prefix}-alice@axentra.test`, profile: { create: { fullName: "Alice" } } } });
    const bob = await prisma.user.create({ data: { email: `${prefix}-bob@axentra.test`, profile: { create: { fullName: "Bob" } } } });
    aliceId = alice.id;
    aliceToken = await signAccessToken(alice.id);
    bobToken = await signAccessToken(bob.id);
  });

  const evaluateJob = interviewsJobs["interviews.evaluate"]!;
  const watchdogJob = interviewsJobs["interviews.watchdog"]!;

  beforeEach(() => {
    vi.mocked(publish).mockClear();
    vi.mocked(llm.generateStructured).mockReset();
    vi.mocked(voiceSession.mintEphemeralSession).mockReset();
  });

  afterAll(async () => {
    await prisma.skillTag.deleteMany({ where: { slug: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("provisions an interview with JD + CV highlights, returns token and single-use ticket", async () => {
    const appId = (
      await authAs(aliceToken).post("/applications", {
        companyName: "ScaleCo",
        position: "Staff Backend Engineer",
        appliedDate: "2026-12-10",
        jobType: "FULL_TIME",
        location: "Remote",
        jobDescriptionRaw: "Lead Go and PostgreSQL infrastructure.",
      })
    ).body.data.id as string;

    const doc = await prisma.resumeDocument.create({
      data: {
        userId: aliceId,
        title: "Master",
        versions: {
          create: {
            versionNumber: 1,
            structuredJson: {
              basics: { fullName: "Alice", email: "", phone: "", location: "", links: [] },
              summary: "Distributed systems engineer.",
              skills: [{ category: "Backend", items: ["Go", "PostgreSQL"] }],
              experience: [
                {
                  id: "exp_1",
                  company: "Acme",
                  role: "Senior Engineer",
                  startDate: "2023-01",
                  endDate: "Present",
                  bullets: [{ bulletId: "exp_1_b1", text: "Scaled Go ingestion workers." }],
                },
              ],
              projects: [],
              education: [],
            },
          },
        },
      },
      include: { versions: true },
    });
    const resumeVersionId = doc.versions[0]!.id;

    vi.mocked(voiceSession.mintEphemeralSession).mockResolvedValue({
      provider: "GEMINI_LIVE",
      model: "gemini-4-live",
      ephemeralToken: "auth_tokens/live_abc",
      expiresAt: "2030-01-01T00:00:00.000Z",
      voiceName: "Puck",
    });

    // Rejects another user's application or resume version
    expect((await authAs(bobToken).post("/interviews", { mode: "JOB_POST_BASED", jobApplicationId: appId })).status).toBe(404);
    expect((await authAs(bobToken).post("/interviews", { mode: "GENERIC", resumeVersionId })).status).toBe(404);

    const provisioned = await authAs(aliceToken).post("/interviews", {
      mode: "JOB_POST_BASED",
      persona: "Principal Distributed Systems Engineer",
      jobApplicationId: appId,
      resumeVersionId,
      targetDurationSec: 600,
    });
    expect(provisioned.status).toBe(201);
    const { interview, voiceSession: vs, wsTicket } = provisioned.body.data;
    expect(interview.state).toBe("PROVISIONED");
    expect(vs.ephemeralToken).toBe("auth_tokens/live_abc");
    expect(wsTicket).toMatch(/^[\w-]{32}$/);

    const promptArg = vi.mocked(voiceSession.mintEphemeralSession).mock.calls[0]![0].systemInstruction;
    expect(promptArg).toContain("Principal Distributed Systems Engineer");
    expect(promptArg).toContain("ScaleCo");
    expect(promptArg).toContain("Scaled Go ingestion workers.");

    // Single-use WS ticket succeeds once and fails on second use
    expect(await consumeWsTicket(wsTicket, interview.id)).toEqual({ userId: aliceId, interviewId: interview.id });
    expect(await consumeWsTicket(wsTicket, interview.id)).toBeNull();

    // Ownership checks on GET
    expect((await authAs(aliceToken).get(`/interviews/${interview.id}`)).status).toBe(200);
    expect((await authAs(bobToken).get(`/interviews/${interview.id}`)).status).toBe(404);

    // Seed turns and verify end -> evaluation -> interview.evaluated
    await prisma.interviewTurn.createMany({
      data: [
        { interviewId: interview.id, sequenceNumber: 1, speaker: "INTERVIEWER", transcriptText: "How do you scale Go workers?", startedOffsetMs: 500 },
        { interviewId: interview.id, sequenceNumber: 2, speaker: "CANDIDATE", transcriptText: "Bounded worker pools with PostgreSQL SKIP LOCKED.", startedOffsetMs: 4000 },
      ],
    });
    vi.mocked(publish).mockClear();
    const ended = await authAs(aliceToken).post(`/interviews/${interview.id}/end`, {});
    expect(ended.status).toBe(202);
    expect(ended.body.data.state).toBe("COMPLETED");
    expect(publish).toHaveBeenCalledWith("interview.completed", { userId: aliceId, interviewId: interview.id });
    expect((await authAs(aliceToken).post(`/interviews/${interview.id}/end`, {})).status).toBe(409);

    vi.mocked(llm.generateStructured).mockResolvedValue({
      technicalScore: 90,
      problemSolvingScore: 80,
      communicationScore: 85,
      clarityScore: 80,
      jdRelevanceScore: 90,
      skillBreakdown: [{ skillName: `${prefix} Go`, score: 90, note: "Solid concurrency and DB queue knowledge." }],
      strengths: ["Practical concurrency design"],
      weaknesses: ["Could detail backpressure metrics"],
      improvementPlanMd: "- Review bounded queue backpressure alerting.",
    });
    vi.mocked(publish).mockClear();
    await evaluateJob.run({ userId: aliceId, interviewId: interview.id }, logger);

    expect(publish).toHaveBeenCalledWith("interview.evaluated", { userId: aliceId, interviewId: interview.id });
    const evaluated = await authAs(aliceToken).get(`/interviews/${interview.id}`);
    expect(evaluated.body.data.state).toBe("EVALUATED");
    // 0.35*90 + 0.25*80 + 0.15*85 + 0.15*90 + 0.10*80 = 31.5 + 20 + 12.75 + 13.5 + 8 = 85.75 -> 85.8
    expect(evaluated.body.data.evaluation.overallScore).toBe(85.8);
    expect(evaluated.body.data.evaluation.strengths).toEqual(["Practical concurrency design"]);
  });

  it("watchdog closes LIVE interviews silent > 90s and enqueues evaluation while leaving active ones LIVE", async () => {
    const staleTime = new Date(Date.now() - 95_000);
    const activeTime = new Date(Date.now() - 10_000);

    const stale = await prisma.mockInterview.create({
      data: {
        userId: aliceId,
        mode: "GENERIC",
        voiceProvider: "GEMINI_LIVE",
        state: "LIVE",
        startedAt: new Date(Date.now() - 180_000),
        lastHeartbeatAt: staleTime,
      },
    });
    const active = await prisma.mockInterview.create({
      data: {
        userId: aliceId,
        mode: "GENERIC",
        voiceProvider: "GEMINI_LIVE",
        state: "LIVE",
        startedAt: new Date(Date.now() - 30_000),
        lastHeartbeatAt: activeTime,
      },
    });

    vi.mocked(publish).mockClear();
    await watchdogJob.run({}, logger);

    expect(publish).toHaveBeenCalledWith("interview.completed", { userId: aliceId, interviewId: stale.id });
    expect(publish).not.toHaveBeenCalledWith("interview.completed", { userId: aliceId, interviewId: active.id });

    const staleAfter = await prisma.mockInterview.findUniqueOrThrow({ where: { id: stale.id } });
    const activeAfter = await prisma.mockInterview.findUniqueOrThrow({ where: { id: active.id } });
    expect(staleAfter.state).toBe("COMPLETED");
    expect(activeAfter.state).toBe("LIVE");
  });

  it("resumes a LIVE interview within 90s with transcript prompt and rejects COMPLETED ones with 409", async () => {
    const live = await prisma.mockInterview.create({
      data: {
        userId: aliceId,
        mode: "TOPIC_BASED",
        topic: "Redis Persistence",
        voiceProvider: "GEMINI_LIVE",
        state: "LIVE",
        startedAt: new Date(Date.now() - 120_000),
        lastHeartbeatAt: new Date(Date.now() - 15_000),
        turns: {
          create: [
            { sequenceNumber: 1, speaker: "INTERVIEWER", transcriptText: "Compare RDB and AOF.", startedOffsetMs: 500 },
            { sequenceNumber: 2, speaker: "CANDIDATE", transcriptText: "RDB takes snapshots while AOF logs writes.", startedOffsetMs: 5000 },
          ],
        },
      },
    });

    vi.mocked(voiceSession.mintEphemeralSession).mockResolvedValue({
      provider: "GEMINI_LIVE",
      model: "gemini-4-live",
      ephemeralToken: "auth_tokens/resumed_1",
      expiresAt: "2030-01-01T00:00:00.000Z",
      voiceName: "Puck",
    });

    const resumed = await authAs(aliceToken).post(`/interviews/${live.id}/resume`, {});
    expect(resumed.status).toBe(200);
    expect(resumed.body.data.lastAckedSequenceNumber).toBe(2);
    expect(resumed.body.data.voiceSession.ephemeralToken).toBe("auth_tokens/resumed_1");
    expect(resumed.body.data.interview.durationSeconds).toBeGreaterThanOrEqual(119);
    const resumePrompt = vi.mocked(voiceSession.mintEphemeralSession).mock.calls[0]![0].systemInstruction;
    expect(resumePrompt).toContain("reconnected after a reload");
    expect(resumePrompt).toContain("Compare RDB and AOF.");

    // Completing it causes subsequent resume attempts to return 409
    await authAs(aliceToken).post(`/interviews/${live.id}/end`, {});
    expect((await authAs(aliceToken).post(`/interviews/${live.id}/resume`, {})).status).toBe(409);

    // Evaluate and then re-evaluate with updated scores
    vi.mocked(llm.generateStructured).mockResolvedValueOnce({
      technicalScore: 70,
      problemSolvingScore: 70,
      communicationScore: 70,
      clarityScore: 70,
      jdRelevanceScore: 70,
      skillBreakdown: [{ skillName: `${prefix} Redis`, score: 70, note: "Covered basics." }],
      strengths: ["Clear overview"],
      weaknesses: ["Skipped fsync intervals"],
      improvementPlanMd: "- Review AOF appendfsync policies.",
    });
    await evaluateJob.run({ userId: aliceId, interviewId: live.id }, logger);

    vi.mocked(publish).mockClear();
    const reEvalRes = await authAs(aliceToken).post(`/interviews/${live.id}/re-evaluate`, {});
    expect(reEvalRes.status).toBe(202);
    expect(reEvalRes.body.data.state).toBe("EVALUATING");
    expect(publish).toHaveBeenCalledWith("interview.completed", { userId: aliceId, interviewId: live.id });

    vi.mocked(llm.generateStructured).mockResolvedValueOnce({
      technicalScore: 90,
      problemSolvingScore: 90,
      communicationScore: 90,
      clarityScore: 90,
      jdRelevanceScore: 90,
      skillBreakdown: [{ skillName: `${prefix} Redis`, score: 90, note: "Thorough trade-offs." }],
      strengths: ["Strong persistence comparison"],
      weaknesses: ["Could touch RDB fork memory overhead"],
      improvementPlanMd: "- Practice copy-on-write fork latency analysis.",
    });
    await evaluateJob.run({ userId: aliceId, interviewId: live.id }, logger);
    const updated = await authAs(aliceToken).get(`/interviews/${live.id}`);
    expect(updated.body.data.state).toBe("EVALUATED");
    expect(updated.body.data.evaluation.overallScore).toBe(90);
  });
});
