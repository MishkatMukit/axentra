import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { prisma } from "../../config/prisma.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";

// Runs only with TEST_DATABASE_URL set. Users are created with this run's prefix and deleted (cascade) afterwards.
describe.skipIf(!process.env.TEST_DATABASE_URL)("habits CRUD (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  let alice: string;
  let bob: string;

  const as = (token: string) => ({
    get: (url: string) => request(app).get(`/api/v1/habits${url}`).set("Authorization", `Bearer ${token}`),
    post: (body: object) => request(app).post("/api/v1/habits").set("Authorization", `Bearer ${token}`).send(body),
    patch: (url: string, body: object) => request(app).patch(`/api/v1/habits${url}`).set("Authorization", `Bearer ${token}`).send(body),
    delete: (url: string) => request(app).delete(`/api/v1/habits${url}`).set("Authorization", `Bearer ${token}`),
  });

  beforeAll(async () => {
    const make = async (name: string) =>
      signAccessToken((await prisma.user.create({ data: { email: `${prefix}-${name}@axentra.test`, profile: { create: { fullName: name } } } })).id);
    alice = await make("alice");
    bob = await make("bob");
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it.each([
    [{ trackingMode: "BINARY", targetValue: 4 }, { targetValue: 1 }],
    [{ trackingMode: "COUNT", targetValue: 3, unitLabel: "problems" }, { targetValue: 3, unitLabel: "problems" }],
    [{ trackingMode: "DURATION_MINUTES", targetValue: 60 }, { targetValue: 60, unitLabel: "min" }],
    [{ trackingMode: "TIME_BLOCKS", targetTimeBlocks: ["MORNING", "EVENING"] }, { targetValue: 2, targetTimeBlocks: ["MORNING", "EVENING"] }],
  ])("creates a %o habit", async (input, expected) => {
    const res = await as(alice).post({ name: "Habit", category: "CAREER", ...input });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject(expected);
  });

  it("rejects mode-specific mistakes with a 400", async () => {
    const blocks = await as(alice).post({ name: "Blocks", category: "STUDY", trackingMode: "TIME_BLOCKS" });
    expect(blocks.status).toBe(400);
    expect(blocks.body.message).toBe("targetTimeBlocks: At least one time block is required");

    expect((await as(alice).post({ name: "Count", category: "STUDY", trackingMode: "COUNT", targetValue: 0 })).status).toBe(400);
    expect((await as(alice).post({ name: "X", category: "NOPE", trackingMode: "BINARY" })).status).toBe(400);
  });

  it("updates with the merged habit re-validated, keeps the mode fixed, and archives", async () => {
    const { body } = await as(alice).post({ name: "Read", category: "STUDY", trackingMode: "COUNT", targetValue: 2, scheduledWeekdays: [1, 2, 3, 4, 5] });
    const id = body.data.id;

    const edited = await as(alice).patch(`/${id}`, { targetValue: 4, trackingMode: "BINARY" });
    expect(edited.body.data).toMatchObject({ targetValue: 4, trackingMode: "COUNT" });

    // Fewer scheduled days than the existing weekly goal (5) fails on the merged habit
    expect((await as(alice).patch(`/${id}`, { scheduledWeekdays: [1, 2] })).status).toBe(400);

    expect((await as(bob).patch(`/${id}`, { name: "Mine" })).status).toBe(404);
    expect((await as(bob).delete(`/${id}`)).status).toBe(404);

    expect((await as(alice).delete(`/${id}`)).status).toBe(204);
    const list = await as(alice).get("/");
    expect(list.body.data.map((h: { id: string }) => h.id)).not.toContain(id);
  });
});
