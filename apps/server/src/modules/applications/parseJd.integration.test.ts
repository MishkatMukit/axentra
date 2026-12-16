import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { logger } from "../../config/logger.js";
import { prisma } from "../../config/prisma.js";
import { llm } from "../../infrastructure/ai/index.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";
import { publish } from "../../shared/event-bus.js";
import { applicationsJobs } from "./applications.jobs.js";

vi.mock("../../infrastructure/ai/index.js", () => ({ llm: { generateStructured: vi.fn() } }));
vi.mock("../../shared/event-bus.js", () => ({ publish: vi.fn() }));

describe.skipIf(!process.env.TEST_DATABASE_URL)("JD parsing (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  const parseJd = applicationsJobs["applications.parse_jd"]!;
  let userId: string;
  let token: string;

  const api = {
    post: (body: object) => request(app).post("/api/v1/applications").set("Authorization", `Bearer ${token}`).send(body),
    patch: (id: string, body: object) => request(app).patch(`/api/v1/applications/${id}`).set("Authorization", `Bearer ${token}`).send(body),
    get: (id: string) => request(app).get(`/api/v1/applications/${id}`).set("Authorization", `Bearer ${token}`),
  };
  const base = { companyName: "Acme", position: "Backend Engineer", appliedDate: "2026-12-01", jobType: "FULL_TIME", location: "Remote" };
  const parsed = {
    roleLevel: "mid",
    requiredSkills: [`${prefix} Go`, `${prefix} PostgreSQL`],
    niceToHaveSkills: [`${prefix} C++`],
    coreResponsibilities: ["Build APIs"],
    domainKeywords: ["payments"],
  };

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `${prefix}@axentra.test`, profile: { create: { fullName: "jd" } } } });
    userId = user.id;
    token = await signAccessToken(user.id);
  });
  beforeEach(() => vi.mocked(publish).mockClear());
  afterAll(async () => {
    await prisma.skillTag.deleteMany({ where: { slug: { startsWith: prefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("emits application.jd_updated only when the JD text changes, and drops the stale parse", async () => {
    const created = await api.post({ ...base, jobDescriptionRaw: "We need Go." });
    expect(created.status).toBe(201);
    const id = created.body.data.id;
    expect(publish).toHaveBeenCalledWith("application.jd_updated", { userId, applicationId: id });

    await prisma.jobApplication.update({ where: { id }, data: { parsedJdJson: parsed } });
    vi.mocked(publish).mockClear();
    await api.patch(id, { jobDescriptionRaw: "We need Go.", notes: "resaved form" });
    expect(publish).not.toHaveBeenCalled();
    expect((await api.get(id)).body.data.parsedJd).toEqual(parsed);

    await api.patch(id, { jobDescriptionRaw: "We need Go and Rust." });
    expect(publish).toHaveBeenCalledTimes(1);
    expect((await api.get(id)).body.data.parsedJd).toBeNull();
  });

  it("rejects a JD over 15,000 characters", async () => {
    expect((await api.post({ ...base, jobDescriptionRaw: "x".repeat(15_001) })).status).toBe(400);
  });

  it("parse_jd fills parsedJd and skill tags, and is safe to run twice", async () => {
    const id = (await api.post({ ...base, jobDescriptionRaw: "Go, PostgreSQL; C++ a plus" })).body.data.id;
    vi.mocked(llm.generateStructured).mockResolvedValue(parsed);

    await parseJd.run({ userId, applicationId: id }, logger);
    await parseJd.run({ userId, applicationId: id }, logger);

    expect((await api.get(id)).body.data.parsedJd).toEqual(parsed);
    const tags = await prisma.skillTag.findMany({ where: { slug: { startsWith: prefix } }, orderBy: { slug: "asc" } });
    expect(tags.map((t) => t.slug)).toEqual([`${prefix}-c-plus-plus`, `${prefix}-go`, `${prefix}-postgresql`]);
    expect(vi.mocked(llm.generateStructured).mock.calls[0]![0]).toMatchObject({ userId, module: "applications", operation: "parse_jd" });
  });

  it("does not save a parse of text the user has since replaced", async () => {
    const id = (await api.post({ ...base, jobDescriptionRaw: "old text" })).body.data.id;
    vi.mocked(llm.generateStructured).mockImplementation(async () => {
      await api.patch(id, { jobDescriptionRaw: "new text" });
      return parsed;
    });
    await parseJd.run({ userId, applicationId: id }, logger);
    expect((await api.get(id)).body.data.parsedJd).toBeNull();
  });
});
