import { describe, expect, it } from "vitest";
import { ApproveTailorRunSchema, CreateTailorRunSchema, ResumeJsonSchema } from "./resumes.ts";

const cv = {
  basics: { fullName: "Ada", email: "", phone: "", location: "", links: [] },
  summary: "",
  skills: [{ category: "Backend", items: ["Node.js"] }],
  experience: [
    { id: "exp_1", company: "Acme", role: "Engineer", startDate: "2024-01", endDate: "Present", bullets: [{ bulletId: "exp_1_b1", text: "Built APIs" }] },
  ],
  projects: [{ id: "proj_1", name: "Axentra", techStack: ["TypeScript"], bullets: [{ bulletId: "proj_1_b1", text: "Shipped it" }] }],
  education: [],
};

describe("ResumeJsonSchema", () => {
  it("accepts the canonical shape", () => {
    expect(ResumeJsonSchema.safeParse(cv).success).toBe(true);
  });

  it("rejects duplicate ids, since diffs address lines by id", () => {
    const dup = { ...cv, projects: [{ ...cv.projects[0], bullets: [{ bulletId: "exp_1_b1", text: "x" }] }] };
    expect(ResumeJsonSchema.safeParse(dup).error?.issues[0]?.message).toBe('Duplicate id "exp_1_b1"');
  });

  it("rejects malformed dates", () => {
    const bad = { ...cv, experience: [{ ...cv.experience[0], startDate: "Jan 2024" }] };
    expect(ResumeJsonSchema.safeParse(bad).success).toBe(false);
  });
});

describe("CreateTailorRunSchema", () => {
  it("requires a non-empty jobApplicationId", () => {
    expect(CreateTailorRunSchema.safeParse({ jobApplicationId: "app_123" }).success).toBe(true);
    expect(CreateTailorRunSchema.safeParse({ jobApplicationId: "   " }).success).toBe(false);
  });
});

describe("ApproveTailorRunSchema", () => {
  it("requires editedText when action is EDIT", () => {
    expect(
      ApproveTailorRunSchema.safeParse({ bullets: [{ bulletId: "exp_1_b1", action: "EDIT", editedText: "" }] }).success,
    ).toBe(false);
    expect(
      ApproveTailorRunSchema.safeParse({
        summary: { action: "ACCEPT" },
        bullets: [{ bulletId: "exp_1_b1", action: "EDIT", editedText: "Rewrote bullet" }],
      }).success,
    ).toBe(true);
  });
});
