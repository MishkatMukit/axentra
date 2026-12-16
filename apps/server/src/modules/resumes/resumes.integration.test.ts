import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { logger } from "../../config/logger.js";
import { prisma } from "../../config/prisma.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";
import { storage } from "../../infrastructure/storage/index.js";
import { publish } from "../../shared/event-bus.js";
import { resumesJobs } from "./resumes.jobs.js";

vi.mock("../../shared/event-bus.js", () => ({ publish: vi.fn() }));
vi.mock("../../infrastructure/storage/index.js", () => ({
  storage: {
    uploadBuffer: vi.fn(async ({ key, buffer }: { key: string; buffer: Buffer }) => ({ storageKey: key, bytes: buffer.length })),
    getSignedDownloadUrl: vi.fn(async () => ({ url: "https://files.example/signed", expiresAt: new Date("2030-01-01T00:00:00Z") })),
  },
}));

describe.skipIf(!process.env.TEST_DATABASE_URL)("resumes (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  let alice: string;
  let bob: string;

  const as = (token: string) => ({
    get: (url: string) => request(app).get(`/api/v1/resumes${url}`).set("Authorization", `Bearer ${token}`),
    post: (url: string, body: object) => request(app).post(`/api/v1/resumes${url}`).set("Authorization", `Bearer ${token}`).send(body),
  });
  const newUser = async (name: string) => {
    const user = await prisma.user.create({ data: { email: `${prefix}-${name}@axentra.test`, profile: { create: { fullName: name } } } });
    return signAccessToken(user.id);
  };
  const cv = (bullet: string) => ({
    basics: { fullName: "Alice", email: "", phone: "", location: "", links: [] },
    summary: "",
    skills: [],
    experience: [{ id: "exp_1", company: "Acme", role: "Engineer", startDate: "2024-01", endDate: "Present", bullets: [{ bulletId: "exp_1_b1", text: bullet }] }],
    projects: [],
    education: [],
  });

  beforeAll(async () => {
    alice = await newUser("alice");
    bob = await newUser("bob");
  });
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("editing creates version N+1 and leaves version N unchanged", async () => {
    const doc = await as(alice).post("", { title: "Master CV" });
    expect(doc.status).toBe(201);
    expect(doc.body.data).toMatchObject({ kind: "MASTER", latestVersion: null, versions: [] });
    const docId = doc.body.data.id;

    const v1 = await as(alice).post(`/${docId}/versions`, { structuredJson: cv("Built APIs") });
    const v2 = await as(alice).post(`/${docId}/versions`, { structuredJson: cv("Built APIs serving 1M requests a day") });
    expect([v1.status, v2.status]).toEqual([202, 202]);
    expect(publish).toHaveBeenCalledWith("resume.version_created", { userId: expect.any(String), versionId: v2.body.data.id });
    expect([v1.body.data.versionNumber, v2.body.data.versionNumber]).toEqual([1, 2]);

    const again = await as(alice).get(`/versions/${v1.body.data.id}`);
    expect(again.body.data.structuredJson.experience[0].bullets[0].text).toBe("Built APIs");
    expect(again.body.data.pdfReady).toBe(false);

    const detail = await as(alice).get(`/${docId}`);
    expect(detail.body.data.versions.map((v: { versionNumber: number }) => v.versionNumber)).toEqual([2, 1]);
    expect((await as(alice).get("")).body.data[0].latestVersion.versionNumber).toBe(2);
  });

  it("compile_pdf builds and stores the PDF once; download is signed only after that", async () => {
    const docId = (await as(alice).post("", { title: "PDF" })).body.data.id;
    const versionId = (await as(alice).post(`/${docId}/versions`, { structuredJson: cv("Shipped it") })).body.data.id;
    const userId = (await prisma.resumeVersion.findUniqueOrThrow({ where: { id: versionId }, select: { document: { select: { userId: true } } } })).document.userId;

    expect((await as(alice).get(`/versions/${versionId}/download`)).status).toBe(409);

    const compile = resumesJobs["resumes.compile_pdf"]!;
    await compile.run({ userId, versionId }, logger);
    await compile.run({ userId, versionId }, logger);
    expect(storage.uploadBuffer).toHaveBeenCalledTimes(1);
    expect(vi.mocked(storage.uploadBuffer).mock.calls[0]![0]).toMatchObject({
      key: `axentra/${userId}/resumes/${versionId}.pdf`,
      assetKind: "DOCUMENT",
      mimeType: "application/pdf",
    });
    expect(vi.mocked(storage.uploadBuffer).mock.calls[0]![0].buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect((await as(alice).get(`/versions/${versionId}`)).body.data.pdfReady).toBe(true);

    const dl = await as(alice).get(`/versions/${versionId}/download`);
    expect(dl.status).toBe(200);
    expect(dl.body.data).toEqual({ url: "https://files.example/signed", expiresAt: "2030-01-01T00:00:00.000Z" });
    expect(storage.getSignedDownloadUrl).toHaveBeenCalledWith(expect.objectContaining({ assetKind: "DOCUMENT", ttlSeconds: 300 }));
    expect((await as(bob).get(`/versions/${versionId}/download`)).status).toBe(404);
  }, 30_000);

  it("rejects an invalid resume", async () => {
    const docId = (await as(alice).post("", { title: "Bad" })).body.data.id;
    const res = await as(alice).post(`/${docId}/versions`, { structuredJson: { ...cv("x"), basics: { ...cv("x").basics, fullName: "" } } });
    expect(res.status).toBe(400);
  });

  it("hides one user's resumes from another", async () => {
    const docId = (await as(alice).post("", { title: "Private" })).body.data.id;
    const versionId = (await as(alice).post(`/${docId}/versions`, { structuredJson: cv("secret") })).body.data.id;
    expect((await as(bob).get(`/${docId}`)).status).toBe(404);
    expect((await as(bob).get(`/versions/${versionId}`)).status).toBe(404);
    expect((await as(bob).post(`/${docId}/versions`, { structuredJson: cv("hijack") })).status).toBe(404);
    expect((await as(bob).get("")).body.data).toEqual([]);
  });
});
