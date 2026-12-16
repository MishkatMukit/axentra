import RedisMock from "ioredis-mock";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { logger } from "../../config/logger.js";
import { prisma } from "../../config/prisma.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";
import { publish } from "../../shared/event-bus.js";
import { analyticsJobs } from "./analytics.jobs.js";
import { analyticsFacade } from "./index.js";

vi.mock("../../config/redis.js", () => ({ redis: new RedisMock() }));
vi.mock("../../shared/event-bus.js", () => ({ publish: vi.fn() }));

describe.skipIf(!process.env.TEST_DATABASE_URL)("analytics skill mastery (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  const updateMastery = analyticsJobs["analytics.update_mastery"]!;
  const recalcReadiness = analyticsJobs["analytics.recalc_readiness"]!;
  let aliceId: string;
  let bobId: string;
  let aliceToken: string;
  let bobToken: string;

  beforeAll(async () => {
    const alice = await prisma.user.create({ data: { email: `${prefix}-alice@axentra.test`, profile: { create: { fullName: "Alice" } } } });
    const bob = await prisma.user.create({ data: { email: `${prefix}-bob@axentra.test`, profile: { create: { fullName: "Bob" } } } });
    aliceId = alice.id;
    bobId = bob.id;
    aliceToken = await signAccessToken(alice.id);
    bobToken = await signAccessToken(bob.id);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.skillTag.deleteMany({ where: { slug: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("updates EWMA mastery from graded prep and evaluated interview, ranked lowest first", async () => {
    const pgSlug = `${prefix}-postgresql`;
    const redisSlug = `${prefix}-redis`;
    const goSlug = `${prefix}-go`;
    await analyticsFacade.upsertSkillTags([`${prefix} PostgreSQL`, `${prefix} Redis`, `${prefix} Go`]);

    const prep = await prisma.prepSession.create({
      data: {
        userId: aliceId,
        mode: "TOPIC_BASED",
        title: "Storage",
        topicQuery: "Storage",
        status: "GRADED",
        overallScore: 70,
        completedAt: new Date(),
        items: {
          create: [
            {
              orderIndex: 0,
              questionType: "MCQ",
              skillTagSlug: pgSlug,
              promptText: "Q1",
              referenceAnswer: "A",
              score: 60,
            },
            {
              orderIndex: 1,
              questionType: "SHORT_ANSWER",
              skillTagSlug: redisSlug,
              promptText: "Q2",
              referenceAnswer: "B",
              score: 90,
            },
          ],
        },
      },
    });

    await updateMastery.run({ userId: aliceId, sessionId: prep.id }, logger);

    const lowRes = await request(app).get("/api/v1/analytics/readiness").set("Authorization", `Bearer ${aliceToken}`);
    expect(lowRes.status).toBe(200);
    expect(lowRes.body.data.current).toMatchObject({
      interviewComponent: null,
      prepComponent: 70,
      habitComponent: null,
      readinessScore: 70,
      confidenceLevel: "LOW",
    });

    const interview = await prisma.mockInterview.create({
      data: {
        userId: aliceId,
        mode: "GENERIC",
        voiceProvider: "GEMINI_LIVE",
        state: "EVALUATED",
        evaluation: {
          create: {
            promptVersion: "evaluate_interview.v1",
            technicalScore: 80,
            problemSolvingScore: 80,
            communicationScore: 80,
            clarityScore: 80,
            jdRelevanceScore: 80,
            overallScore: 80,
            skillBreakdownJson: [
              // 0.35 * 100 + 0.65 * 60 = 74
              { skillSlug: pgSlug, score: 100, note: "Great indexing detail." },
              { skillSlug: goSlug, score: 50, note: "Needs channel practice." },
            ],
            strengths: ["PostgreSQL"],
            weaknesses: ["Go"],
            improvementPlanMd: "- Practice Go.",
          },
        },
      },
    });

    await updateMastery.run({ userId: aliceId, interviewId: interview.id }, logger);

    const res = await request(app).get("/api/v1/analytics/skills").set("Authorization", `Bearer ${aliceToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.map((s: { skillTagSlug: string; ewmaScore: number; sampleCount: number }) => [s.skillTagSlug, s.ewmaScore, s.sampleCount])).toEqual([
      [goSlug, 50, 1],
      [pgSlug, 74, 2],
      [redisSlug, 90, 1],
    ]);

    expect(await analyticsFacade.getWeakestSkillTags(aliceId, 2)).toEqual([`${prefix} Go`, `${prefix} PostgreSQL`]);
    expect((await request(app).get("/api/v1/analytics/skills").set("Authorization", `Bearer ${bobToken}`)).body.data).toEqual([]);

    const mediumRes = await request(app).get("/api/v1/analytics/readiness").set("Authorization", `Bearer ${aliceToken}`);
    expect(mediumRes.status).toBe(200);
    expect(mediumRes.body.data.current).toMatchObject({
      interviewComponent: 80,
      prepComponent: 70,
      habitComponent: null,
      readinessScore: 76,
      confidenceLevel: "MEDIUM",
      weakestSkills: [`${prefix} Go`, `${prefix} PostgreSQL`, `${prefix} Redis`],
    });

    // Non-career habit must not pollute career readiness; career habit raises confidence to HIGH
    const nonCareerHabit = await request(app)
      .post("/api/v1/habits")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        name: "Stretch",
        category: "HEALTH",
        contributesToCareer: false,
        trackingMode: "BINARY",
        targetValue: 1,
        scheduledWeekdays: [1, 2, 3, 4, 5, 6, 7],
      });
    expect(nonCareerHabit.status).toBe(201);
    await request(app)
      .post(`/api/v1/habits/${nonCareerHabit.body.data.id}/check-ins`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .set("Idempotency-Key", randomUUID())
      .send({});

    const careerHabit = await request(app)
      .post("/api/v1/habits")
      .set("Authorization", `Bearer ${aliceToken}`)
      .send({
        name: "Solve SQL problem",
        category: "CAREER",
        contributesToCareer: true,
        trackingMode: "BINARY",
        targetValue: 1,
        scheduledWeekdays: [1, 2, 3, 4, 5, 6, 7],
      });
    expect(careerHabit.status).toBe(201);
    const checkInRes = await request(app)
      .post(`/api/v1/habits/${careerHabit.body.data.id}/check-ins`)
      .set("Authorization", `Bearer ${aliceToken}`)
      .set("Idempotency-Key", randomUUID())
      .send({});
    expect(checkInRes.status).toBe(201);
    expect(publish).toHaveBeenCalledWith("habit.day_updated", {
      userId: aliceId,
      habitId: careerHabit.body.data.id,
      localDate: checkInRes.body.data.rollup.localDate,
    });

    await recalcReadiness.run(
      { userId: aliceId, habitId: careerHabit.body.data.id, localDate: checkInRes.body.data.rollup.localDate },
      logger,
    );

    const highRes = await request(app).get("/api/v1/analytics/readiness?days=14").set("Authorization", `Bearer ${aliceToken}`);
    expect(highRes.status).toBe(200);
    // 0.45 * 80 + 0.30 * 70 + 0.25 * 100 = 82
    expect(highRes.body.data.current).toMatchObject({
      interviewComponent: 80,
      prepComponent: 70,
      habitComponent: 100,
      readinessScore: 82,
      confidenceLevel: "HIGH",
    });
    expect(highRes.body.data.history).toHaveLength(1);

    const bobRes = await request(app).get("/api/v1/analytics/readiness").set("Authorization", `Bearer ${bobToken}`);
    expect(bobRes.status).toBe(200);
    expect(bobRes.body.data).toEqual({ current: null, history: [] });
  }, 15_000);

  it("aggregates AI token usage and spend by module and date per user", async () => {
    await prisma.aiExecutionLog.createMany({
      data: [
        {
          userId: aliceId,
          module: "prep",
          operation: "generate_session",
          model: "gemini-2.5-flash",
          promptVersion: "v1",
          inputTokens: 1000,
          outputTokens: 400,
          latencyMs: 510,
          estimatedCostUsd: 0.0012,
          succeeded: true,
        },
        {
          userId: aliceId,
          module: "resumes",
          operation: "tailor_cv",
          model: "gemini-2.5-flash",
          promptVersion: "v1",
          inputTokens: 2000,
          outputTokens: 600,
          latencyMs: 820,
          estimatedCostUsd: 0.0028,
          succeeded: true,
        },
        {
          userId: bobId,
          module: "interviews",
          operation: "evaluate",
          model: "gemini-2.5-flash",
          promptVersion: "v1",
          inputTokens: 5000,
          outputTokens: 1000,
          latencyMs: 900,
          estimatedCostUsd: 0.01,
          succeeded: true,
        },
      ],
    });

    const usageRes = await request(app).get("/api/v1/analytics/ai-usage?days=30").set("Authorization", `Bearer ${aliceToken}`);
    expect(usageRes.status).toBe(200);
    expect(usageRes.body.data).toMatchObject({
      days: 30,
      totalCalls: 2,
      totalInputTokens: 3000,
      totalOutputTokens: 1000,
      totalCostUsd: 0.004,
      byModule: [
        { module: "resumes", calls: 1, inputTokens: 2000, outputTokens: 600, estimatedCostUsd: 0.0028 },
        { module: "prep", calls: 1, inputTokens: 1000, outputTokens: 400, estimatedCostUsd: 0.0012 },
      ],
    });
    expect(usageRes.body.data.byDate).toHaveLength(1);
    expect(usageRes.body.data.byDate[0]).toMatchObject({
      calls: 2,
      inputTokens: 3000,
      outputTokens: 1000,
      estimatedCostUsd: 0.004,
    });
  }, 15_000);
});
