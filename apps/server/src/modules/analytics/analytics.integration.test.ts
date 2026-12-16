import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { logger } from "../../config/logger.js";
import { prisma } from "../../config/prisma.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";
import { analyticsJobs } from "./analytics.jobs.js";
import { analyticsFacade } from "./index.js";

describe.skipIf(!process.env.TEST_DATABASE_URL)("analytics skill mastery (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  const updateMastery = analyticsJobs["analytics.update_mastery"]!;
  let aliceId: string;
  let aliceToken: string;
  let bobToken: string;

  beforeAll(async () => {
    const alice = await prisma.user.create({ data: { email: `${prefix}-alice@axentra.test`, profile: { create: { fullName: "Alice" } } } });
    const bob = await prisma.user.create({ data: { email: `${prefix}-bob@axentra.test`, profile: { create: { fullName: "Bob" } } } });
    aliceId = alice.id;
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
  });
});
