import RedisMock from "ioredis-mock";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { prisma } from "../../config/prisma.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";

vi.mock("../../config/redis.js", () => ({ redis: new RedisMock() }));
vi.mock("../../shared/event-bus.js", () => ({ publish: vi.fn() }));

// Runs only with TEST_DATABASE_URL set. Users are created with this run's prefix and deleted (cascade) afterwards.
describe.skipIf(!process.env.TEST_DATABASE_URL)("habit check-ins (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  let token: string;

  const newHabit = async (body: object) =>
    (await request(app).post("/api/v1/habits").set("Authorization", `Bearer ${token}`).send({ name: "H", category: "CAREER", ...body })).body.data.id as string;
  const checkIn = (habitId: string, body: object = {}, key = randomUUID()) =>
    request(app).post(`/api/v1/habits/${habitId}/check-ins`).set("Authorization", `Bearer ${token}`).set("Idempotency-Key", key).send(body);
  const undo = (habitId: string, checkInId: string) =>
    request(app).delete(`/api/v1/habits/${habitId}/check-ins/${checkInId}`).set("Authorization", `Bearer ${token}`);

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `${prefix}@axentra.test`, profile: { create: { fullName: "T" } } } });
    token = await signAccessToken(user.id);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("sums COUNT check-ins into the day's rollup and recomputes on undo", async () => {
    const id = await newHabit({ trackingMode: "COUNT", targetValue: 4 });

    const first = await checkIn(id, { valueDelta: 3 });
    expect(first.status).toBe(201);
    expect(first.body.data.rollup).toMatchObject({ achievedValue: 3, completionRatio: 0.75, status: "PARTIAL" });

    const second = await checkIn(id, { valueDelta: 2 });
    expect(second.body.data.rollup).toMatchObject({ achievedValue: 5, completionRatio: 1, status: "COMPLETED" });

    const undone = await undo(id, second.body.data.checkIn.id);
    expect(undone.status).toBe(200);
    expect(undone.body.data.rollup).toMatchObject({ achievedValue: 3, status: "PARTIAL" });
    expect((await undo(id, second.body.data.checkIn.id)).status).toBe(404);
  });

  it("freezes the target snapshot on the day's first write", async () => {
    const id = await newHabit({ trackingMode: "COUNT", targetValue: 2 });
    await checkIn(id);
    await request(app).patch(`/api/v1/habits/${id}`).set("Authorization", `Bearer ${token}`).send({ targetValue: 10 });

    const res = await checkIn(id);
    expect(res.body.data.rollup).toMatchObject({ targetValueSnapshot: 2, achievedValue: 2, status: "COMPLETED" });
  });

  it("does not double count an idempotent replay", async () => {
    const id = await newHabit({ trackingMode: "COUNT", targetValue: 5 });
    const key = randomUUID();

    await checkIn(id, {}, key);
    const replay = await checkIn(id, {}, key);

    expect(replay.headers["idempotent-replayed"]).toBe("true");
    expect(await prisma.habitCheckIn.count({ where: { habitId: id } })).toBe(1);
    expect((await prisma.habitDailyRollup.findFirst({ where: { habitId: id } }))?.achievedValue).toBe(1);
  });

  it("serializes concurrent check-ins so none are lost", async () => {
    const id = await newHabit({ trackingMode: "COUNT", targetValue: 10 });

    await Promise.all(Array.from({ length: 5 }, () => checkIn(id)));

    expect((await prisma.habitDailyRollup.findFirst({ where: { habitId: id } }))?.achievedValue).toBe(5);
  });

  it("requires a time block for TIME_BLOCKS and counts each target block once", async () => {
    const id = await newHabit({ trackingMode: "TIME_BLOCKS", targetTimeBlocks: ["MORNING", "EVENING"] });

    expect((await checkIn(id)).status).toBe(400);
    await checkIn(id, { timeBlock: "MORNING" });
    const res = await checkIn(id, { timeBlock: "MORNING" });
    expect(res.body.data.rollup).toMatchObject({ completedTimeBlocks: ["MORNING"], completionRatio: 0.5 });
  });

  it("files a 01:30 check-in under the previous day in /today", async () => {
    const id = await newHabit({ trackingMode: "BINARY" });
    // 01:30 on Dec 21 in Asia/Dhaka (the profile default, cutoff 04:00)
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T19:30:00Z"));
    try {
      token = await signAccessToken((await prisma.user.findUniqueOrThrow({ where: { email: `${prefix}@axentra.test` } })).id);
      const res = await checkIn(id);
      expect(res.body.data.checkIn.localDate).toBe("2026-12-20");

      const today = await request(app).get("/api/v1/habits/today").set("Authorization", `Bearer ${token}`);
      expect(today.body.data.localDate).toBe("2026-12-20");
      const entry = today.body.data.habits.find((h: { habit: { id: string } }) => h.habit.id === id);
      expect(entry).toMatchObject({ scheduledToday: true, rollup: { status: "COMPLETED" } });
      expect(entry.checkIns).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("serves a 12-week matrix from one rollup query", async () => {
    const id = await newHabit({ trackingMode: "BINARY" });
    await checkIn(id);
    const spy = vi.spyOn(prisma.habitDailyRollup, "findMany");

    const res = await request(app).get("/api/v1/habits/matrix").set("Authorization", `Bearer ${token}`);
    const calls = spy.mock.calls.length;
    spy.mockRestore();

    expect(res.status).toBe(200);
    expect(calls).toBe(1);
    const row = res.body.data.habits.find((h: { habit: { id: string } }) => h.habit.id === id);
    expect(row.days).toHaveLength(84);
    expect(row.days.at(-1)).toMatchObject({ date: res.body.data.today, status: "COMPLETED" });
    expect(row.currentStreak).toBe(1);

    const tooLong = await request(app).get("/api/v1/habits/matrix?from=2026-01-01&to=2026-12-01").set("Authorization", `Bearer ${token}`);
    expect(tooLong.status).toBe(400);
  });

  it("requires an Idempotency-Key", async () => {
    const id = await newHabit({ trackingMode: "BINARY" });
    const res = await request(app).post(`/api/v1/habits/${id}/check-ins`).set("Authorization", `Bearer ${token}`).send({});

    expect(res.status).toBe(400);
  });
});
