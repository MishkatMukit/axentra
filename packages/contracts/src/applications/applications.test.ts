import { describe, expect, it } from "vitest";
import { CreateApplicationSchema, JD_MAX_CHARS, ListApplicationsQuerySchema } from "./applications.ts";

const valid = { companyName: " Acme ", position: "Backend Engineer", appliedDate: "2026-12-01", jobType: "FULL_TIME", location: "Remote" };

describe("CreateApplicationSchema", () => {
  it("applies defaults and trims", () => {
    expect(CreateApplicationSchema.parse(valid)).toMatchObject({ companyName: "Acme", status: "APPLIED", workMode: "ONSITE" });
  });

  it("caps the job description at 15,000 characters", () => {
    expect(CreateApplicationSchema.safeParse({ ...valid, jobDescriptionRaw: "x".repeat(JD_MAX_CHARS) }).success).toBe(true);
    expect(CreateApplicationSchema.safeParse({ ...valid, jobDescriptionRaw: "x".repeat(JD_MAX_CHARS + 1) }).success).toBe(false);
  });

  it("rejects an impossible date", () => {
    expect(CreateApplicationSchema.safeParse({ ...valid, appliedDate: "2026-02-30" }).success).toBe(false);
  });
});

describe("ListApplicationsQuerySchema", () => {
  it("coerces query strings and bounds the limit", () => {
    expect(ListApplicationsQuerySchema.parse({ page: "2", limit: "50" })).toMatchObject({ page: 2, limit: 50 });
    expect(ListApplicationsQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
  });
});
