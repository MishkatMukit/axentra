import express from "express";
import RedisMock from "ioredis-mock";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { redis } from "../../config/redis.js";
import catchAsync from "../utils/catchAsync.js";
import { globalErrorHandler } from "./globalErrorHandler.js";
import { idempotency } from "./idempotency.js";
import { requestId } from "./requestId.js";

vi.mock("../../config/redis.js", () => ({ redis: new RedisMock() }));

const makeApp = (handler: () => Promise<{ status: number; body: unknown }>) => {
  const app = express();
  app.use(requestId);
  app.use((req, _res, next) => {
    req.user = { id: String(req.get("x-user") ?? "u1") };
    next();
  });
  app.post(
    "/check-ins",
    idempotency,
    catchAsync(async (_req, res) => {
      const { status, body } = await handler();
      res.status(status).json(body);
    }),
  );
  app.use(globalErrorHandler);
  return app;
};

describe("idempotency middleware", () => {
  it("replays the cached response without re-running the handler", async () => {
    let runs = 0;
    const app = makeApp(async () => ({ status: 201, body: { run: ++runs } }));
    const key = randomUUID();

    const first = await request(app).post("/check-ins").set("Idempotency-Key", key);
    const replay = await request(app).post("/check-ins").set("Idempotency-Key", key);

    expect(first.status).toBe(201);
    expect(replay.status).toBe(201);
    expect(replay.body).toEqual({ run: 1 });
    expect(replay.headers["idempotent-replayed"]).toBe("true");
    expect(runs).toBe(1);
  });

  it("scopes keys per user", async () => {
    let runs = 0;
    const app = makeApp(async () => ({ status: 201, body: { run: ++runs } }));
    const key = randomUUID();

    await request(app).post("/check-ins").set("Idempotency-Key", key).set("x-user", "alice");
    const bob = await request(app).post("/check-ins").set("Idempotency-Key", key).set("x-user", "bob");

    expect(bob.body).toEqual({ run: 2 });
  });

  it("requires a UUID key", async () => {
    const app = makeApp(async () => ({ status: 201, body: {} }));

    expect((await request(app).post("/check-ins")).status).toBe(400);
    expect((await request(app).post("/check-ins").set("Idempotency-Key", "not-a-uuid")).status).toBe(400);
  });

  it("returns 409 while the first request is still running", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const app = makeApp(async () => {
      await gate;
      return { status: 201, body: { ok: true } };
    });
    const key = randomUUID();

    const first = request(app).post("/check-ins").set("Idempotency-Key", key).then((r) => r);
    await vi.waitFor(async () => expect(await redis.get(`idem:u1:POST:/check-ins:${key}`)).toBe("pending"));
    const second = await request(app).post("/check-ins").set("Idempotency-Key", key);
    release();

    expect(second.status).toBe(409);
    expect((await first).status).toBe(201);
  });

  it("does not cache server errors, so a retry runs again", async () => {
    let runs = 0;
    const app = makeApp(async () => (++runs === 1 ? { status: 503, body: { fail: true } } : { status: 201, body: { ok: true } }));
    const key = randomUUID();

    expect((await request(app).post("/check-ins").set("Idempotency-Key", key)).status).toBe(503);
    expect((await request(app).post("/check-ins").set("Idempotency-Key", key)).status).toBe(201);
    expect(runs).toBe(2);
  });
});
