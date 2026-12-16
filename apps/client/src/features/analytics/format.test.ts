import { describe, expect, it } from "vitest";
import { buildReadinessChartPoints, formatModuleName, formatUsd } from "./format";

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
});
