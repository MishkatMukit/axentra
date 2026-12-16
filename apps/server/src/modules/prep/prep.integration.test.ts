import RedisMock from "ioredis-mock";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { logger } from "../../config/logger.js";
import { prisma } from "../../config/prisma.js";
import { llm } from "../../infrastructure/ai/index.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";
import { publish } from "../../shared/event-bus.js";
import { prepJobs } from "./prep.jobs.js";

vi.mock("../../config/redis.js", () => ({ redis: new RedisMock() }));
vi.mock("../../infrastructure/ai/index.js", () => ({ llm: { generateStructured: vi.fn() } }));
vi.mock("../../shared/event-bus.js", () => ({ publish: vi.fn() }));

describe.skipIf(!process.env.TEST_DATABASE_URL)("prep topic generation (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  const generateJob = prepJobs["prep.generate_session"]!;
  const gradeJob = prepJobs["prep.grade_session"]!;
  let aliceId: string;
  let aliceToken: string;
  let bobToken: string;

  const authAs = (token: string) => ({
    get: (path: string) => request(app).get(`/api/v1${path}`).set("Authorization", `Bearer ${token}`),
    post: (path: string, body: object, idem = randomUUID()) =>
      request(app).post(`/api/v1${path}`).set("Authorization", `Bearer ${token}`).set("Idempotency-Key", idem).send(body),
    patch: (path: string, body: object) => request(app).patch(`/api/v1${path}`).set("Authorization", `Bearer ${token}`).send(body),
  });

  beforeAll(async () => {
    const alice = await prisma.user.create({ data: { email: `${prefix}-alice@axentra.test`, profile: { create: { fullName: "Alice" } } } });
    const bob = await prisma.user.create({ data: { email: `${prefix}-bob@axentra.test`, profile: { create: { fullName: "Bob" } } } });
    aliceId = alice.id;
    aliceToken = await signAccessToken(alice.id);
    bobToken = await signAccessToken(bob.id);
  });

  beforeEach(() => {
    vi.mocked(publish).mockClear();
    vi.mocked(llm.generateStructured).mockReset();
  });

  afterAll(async () => {
    await prisma.skillTag.deleteMany({ where: { slug: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("queues topic prep, moves to IN_PROGRESS with ordered items, and omits referenceAnswer", async () => {
    const idem = randomUUID();
    const res = await authAs(aliceToken).post("/prep/sessions", { mode: "TOPIC_BASED", topicQuery: "PostgreSQL Indexing", difficulty: "MEDIUM" }, idem);
    expect(res.status).toBe(202);
    const sessionId = res.body.data.id as string;
    expect(res.body.data.status).toBe("GENERATING");
    expect(publish).toHaveBeenCalledWith("prep.session_requested", { userId: aliceId, sessionId });

    // Idempotent replay does not publish twice
    const replay = await authAs(aliceToken).post("/prep/sessions", { mode: "TOPIC_BASED", topicQuery: "PostgreSQL Indexing", difficulty: "MEDIUM" }, idem);
    expect(replay.headers["idempotent-replayed"]).toBe("true");
    expect(publish).toHaveBeenCalledTimes(1);

    vi.mocked(llm.generateStructured).mockResolvedValue({
      title: "PostgreSQL Indexing & Query Plans",
      studyBriefMd: "# Study Brief\nReview B-Tree, GIN, and composite key ordering.",
      items: [
        {
          questionType: "MCQ",
          skillTag: `${prefix} PostgreSQL`,
          promptText: "Which index is default for equality and range scans?",
          options: ["GIN", "B-Tree", "BRIN", "Hash"],
          referenceAnswer: "B-Tree",
        },
        {
          questionType: "MCQ",
          skillTag: `${prefix} SQL`,
          promptText: "Which command records actual runtime row counts?",
          options: ["EXPLAIN", "EXPLAIN ANALYZE", "ANALYZE", "REINDEX"],
          referenceAnswer: "EXPLAIN ANALYZE",
        },
        {
          questionType: "SHORT_ANSWER",
          skillTag: `${prefix} PostgreSQL`,
          promptText: "When is a partial index smaller and faster than a full index?",
          options: null,
          referenceAnswer: "When queries consistently filter on a selective constant predicate.",
        },
        {
          questionType: "CODE_REVIEW",
          skillTag: `${prefix} SQL`,
          promptText: "Why does WHERE status != 'DONE' often skip a B-Tree index?",
          options: null,
          referenceAnswer: "High selectivity mismatch favors a sequential scan.",
        },
        {
          questionType: "SYSTEM_DESIGN",
          skillTag: `${prefix} Query Plans`,
          promptText: "How would you index a multi-tenant events table queried by tenant and time?",
          options: null,
          referenceAnswer: "Composite index on (tenant_id, created_at DESC) plus partitioning.",
        },
      ],
    });

    await generateJob.run({ userId: aliceId, sessionId }, logger);

    const detail = await authAs(aliceToken).get(`/prep/sessions/${sessionId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.status).toBe("IN_PROGRESS");
    expect(detail.body.data.studyBriefMd).toContain("B-Tree");
    expect(detail.body.data.items).toHaveLength(5);
    expect(detail.body.data.items.map((i: { orderIndex: number }) => i.orderIndex)).toEqual([0, 1, 2, 3, 4]);
    for (const item of detail.body.data.items) {
      expect(item.referenceAnswer).toBeUndefined();
      expect(item.score).toBeUndefined();
      expect(item.aiFeedback).toBeUndefined();
    }

    const list = await authAs(aliceToken).get("/prep/sessions");
    expect(list.status).toBe(200);
    expect(list.body.data[0]).toMatchObject({ id: sessionId, itemCount: 5, status: "IN_PROGRESS" });

    // Autosave per item keeps referenceAnswer stripped both on PATCH and subsequent GET
    const mcqId = detail.body.data.items[0].id as string;
    const openId = detail.body.data.items[2].id as string;
    expect((await authAs(aliceToken).patch(`/prep/sessions/${sessionId}/items/${mcqId}`, { userResponse: "InvalidOpt" })).status).toBe(400);

    const savedMcq = await authAs(aliceToken).patch(`/prep/sessions/${sessionId}/items/${mcqId}`, { userResponse: "B-Tree" });
    expect(savedMcq.status).toBe(200);
    expect(savedMcq.body.data.userResponse).toBe("B-Tree");
    expect(savedMcq.body.data.answeredAt).toBeTruthy();
    expect("referenceAnswer" in savedMcq.body.data).toBe(false);

    const savedOpen = await authAs(aliceToken).patch(`/prep/sessions/${sessionId}/items/${openId}`, {
      userResponse: "When queries target a rare subset like status = 'PENDING'.",
    });
    expect(savedOpen.status).toBe(200);
    expect("referenceAnswer" in savedOpen.body.data).toBe(false);

    const refreshed = await authAs(aliceToken).get(`/prep/sessions/${sessionId}`);
    for (const item of refreshed.body.data.items) {
      expect("referenceAnswer" in item).toBe(false);
    }

    expect((await authAs(bobToken).get(`/prep/sessions/${sessionId}`)).status).toBe(404);
    expect((await authAs(bobToken).patch(`/prep/sessions/${sessionId}/items/${mcqId}`, { userResponse: "B-Tree" })).status).toBe(404);

    // Submit locks the session and queues grading
    vi.mocked(publish).mockClear();
    const submitKey = randomUUID();
    const submitted = await authAs(aliceToken).post(`/prep/sessions/${sessionId}/submit`, {}, submitKey);
    expect(submitted.status).toBe(202);
    expect(submitted.body.data.status).toBe("SUBMITTED");
    expect(publish).toHaveBeenCalledWith("prep.session_submitted", { userId: aliceId, sessionId });

    // Edits are rejected once submitted, and duplicate submits with a fresh key return 409
    expect((await authAs(aliceToken).patch(`/prep/sessions/${sessionId}/items/${mcqId}`, { userResponse: "GIN" })).status).toBe(409);
    expect((await authAs(aliceToken).post(`/prep/sessions/${sessionId}/submit`, {}, randomUUID())).status).toBe(409);

    vi.mocked(llm.generateStructured).mockResolvedValue({
      evaluations: [{ itemId: openId, score: 85, aiFeedback: "Accurate subset explanation; mention smaller index size." }],
    });
    vi.mocked(publish).mockClear();
    await gradeJob.run({ userId: aliceId, sessionId }, logger);

    expect(publish).toHaveBeenCalledWith("prep.session_graded", { userId: aliceId, sessionId });
    const graded = await authAs(aliceToken).get(`/prep/sessions/${sessionId}`);
    expect(graded.status).toBe(200);
    expect(graded.body.data.status).toBe("GRADED");
    // Item 0 (MCQ correct=100), Item 1 (MCQ blank=0), Item 2 (open=85), Items 3 & 4 (blank=0) => 185 / 5 = 37
    expect(graded.body.data.overallScore).toBe(37);
    expect(graded.body.data.items[0]).toMatchObject({ score: 100, referenceAnswer: "B-Tree", aiFeedback: "Correct." });
    expect(graded.body.data.items[2]).toMatchObject({
      score: 85,
      referenceAnswer: "When queries consistently filter on a selective constant predicate.",
      aiFeedback: "Accurate subset explanation; mention smaller index size.",
    });
  });

  it("supports GENERIC (default tracks) and JOB_POST_BASED (parsedJd + missingKeywords)", async () => {
    const genericRes = await authAs(aliceToken).post("/prep/sessions", { mode: "GENERIC", difficulty: "EASY" });
    expect(genericRes.status).toBe(202);
    const genericId = genericRes.body.data.id as string;

    const sampleItems = [
      {
        questionType: "MCQ" as const,
        skillTag: `${prefix} Kafka`,
        promptText: "What guarantees ordering within a Kafka topic?",
        options: ["Consumer group", "Partition key", "Broker ID", "Offset commit"],
        referenceAnswer: "Partition key",
      },
      {
        questionType: "MCQ" as const,
        skillTag: `${prefix} Go`,
        promptText: "Which Go primitive coordinates cancellation across goroutines?",
        options: ["sync.Mutex", "context.Context", "reflect.Value", "defer"],
        referenceAnswer: "context.Context",
      },
      {
        questionType: "SHORT_ANSWER" as const,
        skillTag: `${prefix} Kafka`,
        promptText: "Explain at-least-once delivery trade-offs in Kafka consumers.",
        options: null,
        referenceAnswer: "Requires idempotent handlers because duplicate delivery can happen after rebalance.",
      },
      {
        questionType: "SYSTEM_DESIGN" as const,
        skillTag: `${prefix} gRPC`,
        promptText: "Design an internal gRPC service with deadlines and retries.",
        options: null,
        referenceAnswer: "Propagate deadlines, limit retries with jitter, and guard non-idempotent RPCs.",
      },
      {
        questionType: "BEHAVIORAL" as const,
        skillTag: `${prefix} Ownership`,
        promptText: "Describe a production incident you debugged under time pressure.",
        options: null,
        referenceAnswer: "Structured STAR answer with root cause and preventive guardrail.",
      },
    ];

    vi.mocked(llm.generateStructured).mockResolvedValue({
      title: "Core technical drill",
      studyBriefMd: "# Brief\nCore tracks review.",
      items: sampleItems,
    });
    await generateJob.run({ userId: aliceId, sessionId: genericId }, logger);
    expect(vi.mocked(llm.generateStructured).mock.calls[0]?.[0].userPayload).toMatchObject({
      mode: "GENERIC",
      focusSkills: ["DSA Patterns", "System Design", "Behavioral STAR", "Core CS Fundamentals"],
    });

    // Job-post prep checks ownership + JD + missingKeywords from latest tailor run
    const noJdAppId = (
      await authAs(aliceToken).post("/applications", {
        companyName: "PlainCo",
        position: "SWE",
        appliedDate: "2026-12-10",
        jobType: "FULL_TIME",
        location: "Remote",
      })
    ).body.data.id as string;
    expect((await authAs(aliceToken).post("/prep/sessions", { mode: "JOB_POST_BASED", jobApplicationId: noJdAppId })).status).toBe(400);

    const appId = (
      await authAs(aliceToken).post("/applications", {
        companyName: "StreamCo",
        position: "Distributed Systems Engineer",
        appliedDate: "2026-12-10",
        jobType: "FULL_TIME",
        location: "Remote",
        jobDescriptionRaw: "Build Go and Kafka services with gRPC.",
      })
    ).body.data.id as string;

    const parsedJd = {
      roleLevel: "senior",
      requiredSkills: ["Go", "Kafka"],
      niceToHaveSkills: ["gRPC"],
      coreResponsibilities: ["Operate high-throughput event pipelines"],
      domainKeywords: ["streaming"],
    };
    await prisma.jobApplication.update({ where: { id: appId }, data: { parsedJdJson: parsedJd } });

    const doc = await prisma.resumeDocument.create({
      data: {
        userId: aliceId,
        title: "Master",
        versions: {
          create: {
            versionNumber: 1,
            structuredJson: {
              basics: { fullName: "Alice", email: "", phone: "", location: "", links: [] },
              summary: "",
              skills: [],
              experience: [],
              projects: [],
              education: [],
            },
          },
        },
      },
      include: { versions: true },
    });
    await prisma.resumeTailorRun.create({
      data: {
        userId: aliceId,
        sourceVersionId: doc.versions[0]!.id,
        jobApplicationId: appId,
        status: "COMPLETED",
        missingKeywords: ["Kafka", "gRPC"],
      },
    });

    expect((await authAs(bobToken).post("/prep/sessions", { mode: "JOB_POST_BASED", jobApplicationId: appId })).status).toBe(404);

    vi.mocked(llm.generateStructured).mockClear();
    vi.mocked(llm.generateStructured).mockResolvedValue({
      title: "StreamCo — Distributed Systems Prep",
      studyBriefMd: "# StreamCo Brief\nFocus on Kafka partitioning, Go context, and gRPC deadlines.",
      items: sampleItems,
    });

    const jobPrep = await authAs(aliceToken).post("/prep/sessions", {
      mode: "JOB_POST_BASED",
      jobApplicationId: appId,
      difficulty: "HARD",
    });
    expect(jobPrep.status).toBe(202);
    const jobPrepId = jobPrep.body.data.id as string;

    await generateJob.run({ userId: aliceId, sessionId: jobPrepId }, logger);

    expect(vi.mocked(llm.generateStructured).mock.calls[0]?.[0].userPayload).toMatchObject({
      mode: "JOB_POST_BASED",
      difficulty: "HARD",
      job: {
        companyName: "StreamCo",
        position: "Distributed Systems Engineer",
        parsedJd,
        missingKeywords: ["Kafka", "gRPC"],
      },
    });

    const detail = await authAs(aliceToken).get(`/prep/sessions/${jobPrepId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.status).toBe("IN_PROGRESS");
    expect(detail.body.data.items.some((i: { promptText: string }) => i.promptText.includes("Kafka"))).toBe(true);
    expect(detail.body.data.items.some((i: { promptText: string }) => i.promptText.includes("Go"))).toBe(true);
  });
});
