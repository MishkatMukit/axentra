import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { prisma } from "../../config/prisma.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";

// Runs only with TEST_DATABASE_URL set. Users are created with this run's prefix and deleted (cascade) afterwards.
describe.skipIf(!process.env.TEST_DATABASE_URL)("applications (integration)", () => {
  const app = createApp();
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  let alice: string;
  let bob: string;

  const asUser = (token: string) => ({
    get: (url: string) => request(app).get(`/api/v1/applications${url}`).set("Authorization", `Bearer ${token}`),
    post: (url: string, body: object) => request(app).post(`/api/v1/applications${url}`).set("Authorization", `Bearer ${token}`).send(body),
    patch: (url: string, body: object) => request(app).patch(`/api/v1/applications${url}`).set("Authorization", `Bearer ${token}`).send(body),
    delete: (url: string) => request(app).delete(`/api/v1/applications${url}`).set("Authorization", `Bearer ${token}`),
  });

  const newUser = async (name: string) => {
    const user = await prisma.user.create({
      data: { email: `${prefix}-${name}@axentra.test`, profile: { create: { fullName: name } } },
    });
    return signAccessToken(user.id);
  };

  const base = { position: "Backend Engineer", appliedDate: "2026-12-01", jobType: "FULL_TIME", location: "Remote" };

  beforeAll(async () => {
    alice = await newUser("alice");
    bob = await newUser("bob");
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("creates an application with its first history row", async () => {
    const res = await asUser(alice).post("/", { ...base, companyName: "Acme", status: "SAVED", jobUrl: "" });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ companyName: "Acme", status: "SAVED", workMode: "ONSITE", jobUrl: null, appliedDate: "2026-12-01" });
    expect(res.body.data.statusHistory).toEqual([expect.objectContaining({ fromStatus: null, toStatus: "SAVED" })]);
  });

  it("lists with filters, search and page meta, scoped to the owner", async () => {
    await asUser(alice).post("/", { ...base, companyName: "Globex", workMode: "REMOTE", appliedDate: "2026-12-05" });
    await asUser(alice).post("/", { ...base, companyName: "Initech", jobType: "CONTRACT" });
    await asUser(bob).post("/", { ...base, companyName: "Bob Corp" });

    const page1 = await asUser(alice).get("/?limit=2");
    expect(page1.status).toBe(200);
    expect(page1.body.meta).toEqual({ page: 1, limit: 2, total: 3 });
    expect(page1.body.data[0].companyName).toBe("Globex"); // newest appliedDate first

    expect((await asUser(alice).get("/?workMode=REMOTE")).body.data.map((a: { companyName: string }) => a.companyName)).toEqual(["Globex"]);
    expect((await asUser(alice).get("/?jobType=CONTRACT")).body.meta.total).toBe(1);
    expect((await asUser(alice).get("/?q=initech")).body.data[0].companyName).toBe("Initech");
    expect((await asUser(alice).get("/?q=bob")).body.meta.total).toBe(0);
    expect((await asUser(alice).get("/?status=BOGUS")).status).toBe(400);
  });

  it("returns 404 for another user's application on read, edit and delete", async () => {
    const { body } = await asUser(alice).post("/", { ...base, companyName: "Private" });
    const id = body.data.id;

    expect((await asUser(bob).get(`/${id}`)).status).toBe(404);
    expect((await asUser(bob).patch(`/${id}`, { notes: "mine now" })).status).toBe(404);
    expect((await asUser(bob).delete(`/${id}`)).status).toBe(404);
    expect((await asUser(alice).get(`/${id}`)).body.data.notes).toBeNull();
  });

  it("edits fields and soft-deletes", async () => {
    const { body } = await asUser(alice).post("/", { ...base, companyName: "Hooli" });
    const id = body.data.id;

    const edited = await asUser(alice).patch(`/${id}`, { notes: "Referral from Sam", salaryRange: "$120k" });
    expect(edited.body.data).toMatchObject({ notes: "Referral from Sam", salaryRange: "$120k", status: "APPLIED" });

    expect((await asUser(alice).delete(`/${id}`)).status).toBe(204);
    expect((await asUser(alice).get(`/${id}`)).status).toBe(404);
    expect((await asUser(alice).get("/?q=hooli")).body.meta.total).toBe(0);
    // Soft delete keeps the row
    expect(await prisma.jobApplication.findUnique({ where: { id } })).toMatchObject({ deletedAt: expect.any(Date) });
  });

  it("moves status and appends history in one step", async () => {
    const { body } = await asUser(alice).post("/", { ...base, companyName: "Stark" });
    const id = body.data.id;

    const res = await asUser(alice).patch(`/${id}/status`, { status: "SCREENING", note: "Recruiter call" });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("SCREENING");
    expect(res.body.data.statusHistory.at(-1)).toMatchObject({ fromStatus: "APPLIED", toStatus: "SCREENING", note: "Recruiter call" });

    // Same status again is a no-op, not a duplicate history row
    const again = await asUser(alice).patch(`/${id}/status`, { status: "SCREENING" });
    expect(again.body.data.statusHistory).toHaveLength(2);
    expect((await asUser(bob).patch(`/${id}/status`, { status: "OFFER" })).status).toBe(404);
  });

  it("leaves the status unchanged when the history insert fails", async () => {
    const { body } = await asUser(alice).post("/", { ...base, companyName: "Wayne" });
    const id = body.data.id;

    // Hand the transaction a client whose history insert throws; the real DB transaction must roll back
    const realTransaction = prisma.$transaction.bind(prisma) as (fn: (tx: unknown) => Promise<unknown>) => Promise<unknown>;
    const spy = vi.spyOn(prisma, "$transaction").mockImplementationOnce(((fn: (tx: object) => Promise<unknown>) =>
      realTransaction((tx) =>
        fn(new Proxy(tx as object, {
          get: (target, key) =>
            key === "applicationStatusHistory"
              ? { create: () => Promise.reject(new Error("history insert failed")) }
              : Reflect.get(target, key),
        })),
      )) as never);

    const res = await asUser(alice).patch(`/${id}/status`, { status: "OFFER" });
    spy.mockRestore();

    expect(res.status).toBe(500);
    const row = await prisma.jobApplication.findUnique({ where: { id }, include: { statusHistory: true } });
    expect(row?.status).toBe("APPLIED");
    expect(row?.statusHistory).toHaveLength(1);
  });

  it("serves /funnel (not captured by /:id) from the owner's history", async () => {
    const res = await asUser(bob).get("/funnel");

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ total: 1, stageCounts: { APPLIED: 1 }, conversion: { appliedToScreening: 0 } });
  });

  it("does not let PATCH change the status", async () => {
    const { body } = await asUser(alice).post("/", { ...base, companyName: "Umbrella" });
    const res = await asUser(alice).patch(`/${body.data.id}`, { status: "OFFER" });

    expect(res.body.data.status).toBe("APPLIED");
  });
});
