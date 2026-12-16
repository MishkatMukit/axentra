import RedisMock from "ioredis-mock";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { logger } from "../../config/logger.js";
import { prisma } from "../../config/prisma.js";
import { llm } from "../../infrastructure/ai/index.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";
import { storage } from "../../infrastructure/storage/index.js";
import { publish } from "../../shared/event-bus.js";
import { resumesJobs } from "./resumes.jobs.js";

vi.mock("../../config/redis.js", () => ({ redis: new RedisMock() }));
vi.mock("../../infrastructure/ai/index.js", () => ({ llm: { generateStructured: vi.fn() } }));
vi.mock("../../shared/event-bus.js", () => ({ publish: vi.fn() }));
vi.mock("../../infrastructure/storage/index.js", () => ({
  storage: {
    uploadBuffer: vi.fn(async ({ key, buffer }: { key: string; buffer: Buffer }) => ({ storageKey: key, bytes: buffer.length })),
    getSignedDownloadUrl: vi.fn(async () => ({ url: "https://files.example/tailored-signed", expiresAt: new Date("2030-01-01T00:00:00Z") })),
  },
}));

describe.skipIf(!process.env.TEST_DATABASE_URL)("resume tailoring (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  const runTailor = resumesJobs["resumes.run_tailor"]!;
  let aliceId: string;
  let aliceToken: string;
  let bobToken: string;

  const authAs = (token: string) => ({
    get: (path: string) => request(app).get(`/api/v1${path}`).set("Authorization", `Bearer ${token}`),
    post: (path: string, body: object, idem?: string) => {
      const req = request(app).post(`/api/v1${path}`).set("Authorization", `Bearer ${token}`);
      return (idem ? req.set("Idempotency-Key", idem) : req).send(body);
    },
  });

  const cv = {
    basics: { fullName: "Ada Lovelace", email: "", phone: "", location: "", links: [] },
    summary: "Backend engineer building Node.js APIs.",
    skills: [{ category: "Backend", items: ["Node.js", "PostgreSQL"] }],
    experience: [
      {
        id: "exp_1",
        company: "Acme",
        role: "Engineer",
        startDate: "2024-01",
        endDate: "Present",
        bullets: [
          { bulletId: "exp_1_b1", text: "Built REST APIs in Node.js." },
          { bulletId: "exp_1_b2", text: "Tuned PostgreSQL queries." },
        ],
      },
    ],
    projects: [],
    education: [],
  };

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
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("queues idempotent tailor runs, keeps missing skills out of bullets, and marks failures", async () => {
    const docId = (await authAs(aliceToken).post("/resumes", { title: "Master CV" })).body.data.id as string;
    const versionId = (await authAs(aliceToken).post(`/resumes/${docId}/versions`, { structuredJson: cv })).body.data.id as string;
    const appNoJdId = (
      await authAs(aliceToken).post("/applications", {
        companyName: "NoJdCo",
        position: "Engineer",
        appliedDate: "2026-12-10",
        jobType: "FULL_TIME",
        location: "Remote",
      })
    ).body.data.id as string;
    const appWithJdId = (
      await authAs(aliceToken).post("/applications", {
        companyName: "CloudCo",
        position: "Backend Engineer",
        appliedDate: "2026-12-10",
        jobType: "FULL_TIME",
        location: "Remote",
        jobDescriptionRaw: "Requires Node.js, PostgreSQL, and Kubernetes.",
      })
    ).body.data.id as string;

    await prisma.jobApplication.update({
      where: { id: appWithJdId },
      data: {
        parsedJdJson: {
          roleLevel: "mid",
          requiredSkills: ["Node.js", "PostgreSQL", "Kubernetes"],
          niceToHaveSkills: [],
          coreResponsibilities: ["Run backend services"],
          domainKeywords: ["cloud"],
        },
      },
    });
    vi.mocked(publish).mockClear();

    expect((await authAs(aliceToken).post(`/resumes/versions/${versionId}/tailor`, { jobApplicationId: appWithJdId })).status).toBe(400);
    expect(
      (await authAs(aliceToken).post(`/resumes/versions/${versionId}/tailor`, { jobApplicationId: appNoJdId }, randomUUID())).status,
    ).toBe(400);
    expect(
      (await authAs(bobToken).post(`/resumes/versions/${versionId}/tailor`, { jobApplicationId: appWithJdId }, randomUUID())).status,
    ).toBe(404);

    const idemKey = randomUUID();
    const queued = await authAs(aliceToken).post(`/resumes/versions/${versionId}/tailor`, { jobApplicationId: appWithJdId }, idemKey);
    expect(queued.status).toBe(202);
    const runId = queued.body.data.id as string;
    expect(queued.body.data.status).toBe("PENDING");
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith("resume.tailor_requested", { userId: aliceId, runId });

    const replay = await authAs(aliceToken).post(`/resumes/versions/${versionId}/tailor`, { jobApplicationId: appWithJdId }, idemKey);
    expect(replay.status).toBe(202);
    expect(replay.headers["idempotent-replayed"]).toBe("true");
    expect(replay.body.data.id).toBe(runId);
    expect(publish).toHaveBeenCalledTimes(1);

    vi.mocked(llm.generateStructured).mockResolvedValue({
      extractedJdKeywords: ["Node.js", "PostgreSQL", "Kubernetes"],
      missingKeywords: ["Kubernetes"],
      estimatedAtsBefore: 65,
      estimatedAtsAfter: 80,
      summarySuggestion: null,
      bulletSuggestions: [
        {
          bulletId: "exp_1_b1",
          proposedText: "Architected Node.js REST APIs backing core backend services.",
          matchedJdKeywords: ["Node.js"],
          rationale: "Mirrors JD responsibility wording",
        },
        {
          // Even if the model tries to inject a missing skill, grounding must strip it
          bulletId: "exp_1_b2",
          proposedText: "Tuned PostgreSQL queries for Kubernetes workloads.",
          matchedJdKeywords: ["PostgreSQL", "Kubernetes"],
          rationale: "Mentions unowned skill",
        },
      ],
    });

    await runTailor.run({ userId: aliceId, runId }, logger);

    const completed = await authAs(aliceToken).get(`/resumes/tailor-runs/${runId}`);
    expect(completed.status).toBe(200);
    expect(completed.body.data.status).toBe("COMPLETED");
    expect(completed.body.data.missingKeywords).toEqual(["Kubernetes"]);
    expect(completed.body.data.proposedDiff.bullets).toHaveLength(1);
    expect(completed.body.data.proposedDiff.bullets[0].proposedText).not.toContain("Kubernetes");
    expect((await authAs(bobToken).get(`/resumes/tailor-runs/${runId}`)).status).toBe(404);

    // Approve creates a TAILORED resume version linked to the application and compiles its PDF
    const approveRes = await authAs(aliceToken).post(
      `/resumes/tailor-runs/${runId}/approve`,
      { bullets: [{ bulletId: "exp_1_b1", action: "EDIT", editedText: "Led Node.js REST APIs for backend services." }] },
      randomUUID(),
    );
    expect(approveRes.status).toBe(202);
    const tailoredVersionId = approveRes.body.data.version.id as string;
    expect(approveRes.body.data.version.structuredJson.experience[0].bullets[0].text).toBe("Led Node.js REST APIs for backend services.");
    expect(approveRes.body.data.run.resultingVersionId).toBe(tailoredVersionId);
    expect(publish).toHaveBeenCalledWith("resume.version_created", { userId: aliceId, versionId: tailoredVersionId });

    // Linked to application
    const linkedApp = await authAs(aliceToken).get(`/applications/${appWithJdId}`);
    expect(linkedApp.body.data.resumeVersionId).toBe(tailoredVersionId);

    // Second approve with a fresh idempotency key returns 409
    expect(
      (await authAs(aliceToken).post(`/resumes/tailor-runs/${runId}/approve`, { bullets: [] }, randomUUID())).status,
    ).toBe(409);

    // Compile PDF and download linked tailored version
    await resumesJobs["resumes.compile_pdf"]!.run({ userId: aliceId, versionId: tailoredVersionId }, logger);
    const dl = await authAs(aliceToken).get(`/resumes/versions/${tailoredVersionId}/download`);
    expect(dl.status).toBe(200);
    expect(dl.body.data.url).toBe("https://files.example/tailored-signed");
    expect(storage.uploadBuffer).toHaveBeenCalledTimes(1);

    // Final failure handler sets FAILED + errorMessage on a pending run
    const failedRun = await authAs(aliceToken).post(`/resumes/versions/${versionId}/tailor`, { jobApplicationId: appWithJdId }, randomUUID());
    const failedId = failedRun.body.data.id as string;
    await runTailor.onFinalFailure!({ userId: aliceId, runId: failedId }, "LLM timeout");
    const failedView = await authAs(aliceToken).get(`/resumes/tailor-runs/${failedId}`);
    expect(failedView.body.data).toMatchObject({ status: "FAILED", errorMessage: "LLM timeout" });
  });
});
