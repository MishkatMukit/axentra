import { describe, expect, it } from "vitest";
import { ConfidenceLevelSchema, SkillMasterySchema } from "./analytics.ts";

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
});
