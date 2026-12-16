import { describe, expect, it } from "vitest";
import { ConfidenceLevelSchema, ReadinessQuerySchema, ReadinessResponseSchema, SkillMasterySchema } from "./analytics.ts";

describe("analytics contracts", () => {
  it("validates confidence levels and skill mastery DTOs", () => {
    expect(ConfidenceLevelSchema.safeParse("HIGH").success).toBe(true);
    expect(
      SkillMasterySchema.safeParse({
        skillTagSlug: "postgresql",
        displayName: "PostgreSQL",
        category: "uncategorized",
        ewmaScore: 74.5,
        sampleCount: 3,
        lastAssessedAt: "2026-12-16T00:00:00.000Z",
      }).success,
    ).toBe(true);
  });

  it("validates readiness query bounds and response payload", () => {
    expect(ReadinessQuerySchema.parse({})).toEqual({ days: 30 });
    expect(ReadinessQuerySchema.parse({ days: "14" })).toEqual({ days: 14 });
    expect(ReadinessQuerySchema.safeParse({ days: 0 }).success).toBe(false);
    expect(ReadinessQuerySchema.safeParse({ days: 91 }).success).toBe(false);

    expect(
      ReadinessResponseSchema.safeParse({
        current: {
          snapshotDate: "2026-12-16",
          interviewComponent: 82,
          prepComponent: null,
          habitComponent: 90,
          readinessScore: 84.9,
          confidenceLevel: "MEDIUM",
          weakestSkills: ["Go"],
        },
        history: [],
      }).success,
    ).toBe(true);
  });
});
