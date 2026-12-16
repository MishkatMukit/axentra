import { describe, expect, it } from "vitest";
import {
  buildAnalyticsCsv,
  buildReadinessChartPoints,
  buildSparklinePaths,
  computeSeriesDelta,
  computeWeightedContributions,
  escapeCsvCell,
  formatModuleName,
  formatUsd,
} from "./format";

describe("analytics dashboard formatting", () => {
  it("formats micro-dollar AI costs cleanly without rounding tiny amounts to zero", () => {
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(0.0042)).toBe("$0.0042");
    expect(formatUsd(1.256)).toBe("$1.26");
  });

  it("maps known module slugs to readable labels", () => {
    expect(formatModuleName("resumes")).toBe("Resume tailoring");
    expect(formatModuleName("prep")).toBe("Prep drills");
    expect(formatModuleName("custom_agent")).toBe("Custom agent");
  });

  it("projects single and multi-point readiness snapshots onto SVG coordinates", () => {
    expect(buildReadinessChartPoints([])).toEqual([]);

    const single = buildReadinessChartPoints([{ snapshotDate: "2026-12-16", readinessScore: 50 }], 200, 100, 20, 10);
    expect(single).toEqual([{ date: "2026-12-16", score: 50, x: 100, y: 50 }]);

    const multi = buildReadinessChartPoints(
      [
        { snapshotDate: "2026-12-15", readinessScore: 0 },
        { snapshotDate: "2026-12-16", readinessScore: 100 },
      ],
      200,
      100,
      20,
      10,
    );
    expect(multi[0]).toEqual({ date: "2026-12-15", score: 0, x: 20, y: 90 });
    expect(multi[1]).toEqual({ date: "2026-12-16", score: 100, x: 180, y: 10 });
  });

  it("builds sparklines, deltas, and weighted contributions accurately", () => {
    expect(buildSparklinePaths([null, null])).toBeNull();
    expect(buildSparklinePaths([80])?.linePath).toMatch(/^M3,/);
    expect(computeSeriesDelta([null, 65])).toBeNull();
    expect(computeSeriesDelta([65, null, 72.5])).toEqual({ delta: 7.5, previous: 65 });

    // Cold-start 2 signals: 0.60 * 80 + 0.40 * 70 = 48 + 28 = 76
    expect(
      computeWeightedContributions({
        snapshotDate: "2026-12-16",
        interviewComponent: 80,
        prepComponent: 70,
        habitComponent: null,
        readinessScore: 76,
        confidenceLevel: "MEDIUM",
        weakestSkills: [],
      }),
    ).toEqual({ interview: 48, prep: 28, habit: 0 });
  });

  it("escapes CSV cells safely against formula injection", () => {
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell("a,b")).toBe('"a,b"');
    const csv = buildAnalyticsCsv({
      days: 30,
      skills: [{ skillTagSlug: "go", displayName: "Go", category: "uncategorized", ewmaScore: 55, sampleCount: 2, lastAssessedAt: "2026-12-16T00:00:00Z" }],
    });
    expect(csv).toContain("Skill mastery,Go,55,Samples:2,go");
  });
});
