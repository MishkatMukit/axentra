import { describe, expect, it } from "vitest";
import { computeOverallScore, normalizeEvaluation } from "./rubric.js";

describe("interview rubric", () => {
  it("computes the spec 5.5 weighted overall score", () => {
    expect(
      computeOverallScore({
        technicalScore: 80,
        problemSolvingScore: 60,
        communicationScore: 100,
        jdRelevanceScore: 40,
        clarityScore: 50,
      }),
    ).toBe(69); // 28 + 15 + 15 + 6 + 5 = 69
  });

  it("normalizes skill breakdown slugs cleanly", () => {
    const out = normalizeEvaluation({
      technicalScore: 90,
      problemSolvingScore: 80,
      communicationScore: 85,
      clarityScore: 75,
      jdRelevanceScore: 70,
      skillBreakdown: [{ skillName: "PostgreSQL", score: 92, note: "Explained B-Tree tradeoffs clearly." }],
      strengths: ["Clear systems reasoning"],
      weaknesses: ["Could quantify memory footprint"],
      improvementPlanMd: "- Practice index selectivity calculations.",
    });

    expect(out.overallScore).toBe(82.3);
    expect(out.skillBreakdown).toEqual([{ skillSlug: "postgresql", score: 92, note: "Explained B-Tree tradeoffs clearly." }]);
    expect(out.skillNames).toEqual(["PostgreSQL"]);
  });
});
