import { describe, expect, it } from "vitest";
import { computeHabitWindowScore, computeReadiness } from "./readiness.js";

describe("computeReadiness (cold-start weight re-normalization)", () => {
  it("returns null when zero components are active", () => {
    expect(computeReadiness({ interviewScores: [], prepScores: [], habitComponent: null })).toBeNull();
  });

  it("assigns full weight and LOW confidence for each single active component", () => {
    expect(computeReadiness({ interviewScores: [70, 90], prepScores: [], habitComponent: null })).toEqual({
      interviewComponent: 80,
      prepComponent: null,
      habitComponent: null,
      readinessScore: 80,
      confidenceLevel: "LOW",
    });

    expect(computeReadiness({ interviewScores: [], prepScores: [65], habitComponent: null })).toEqual({
      interviewComponent: null,
      prepComponent: 65,
      habitComponent: null,
      readinessScore: 65,
      confidenceLevel: "LOW",
    });

    expect(computeReadiness({ interviewScores: [], prepScores: [], habitComponent: 72.4 })).toEqual({
      interviewComponent: null,
      prepComponent: null,
      habitComponent: 72.4,
      readinessScore: 72.4,
      confidenceLevel: "LOW",
    });
  });

  it("re-normalizes weights proportionally and assigns MEDIUM confidence for any 2 active components", () => {
    // 0.45 / 0.75 = 0.60, 0.30 / 0.75 = 0.40 => 0.60 * 80 + 0.40 * 60 = 72
    expect(computeReadiness({ interviewScores: [80], prepScores: [60], habitComponent: null })).toEqual({
      interviewComponent: 80,
      prepComponent: 60,
      habitComponent: null,
      readinessScore: 72,
      confidenceLevel: "MEDIUM",
    });

    // 0.45 / 0.70 * 70 + 0.25 / 0.70 * 84 = 45 + 30 = 75
    expect(computeReadiness({ interviewScores: [70], prepScores: [], habitComponent: 84 })).toEqual({
      interviewComponent: 70,
      prepComponent: null,
      habitComponent: 84,
      readinessScore: 75,
      confidenceLevel: "MEDIUM",
    });

    // 0.30 / 0.55 * 55 + 0.25 / 0.55 * 88 = 30 + 40 = 70
    expect(computeReadiness({ interviewScores: [], prepScores: [55], habitComponent: 88 })).toEqual({
      interviewComponent: null,
      prepComponent: 55,
      habitComponent: 88,
      readinessScore: 70,
      confidenceLevel: "MEDIUM",
    });
  });

  it("uses 0.45 / 0.30 / 0.25 and HIGH confidence when all 3 components are active", () => {
    // 0.45 * 80 + 0.30 * 70 + 0.25 * 100 = 36 + 21 + 25 = 82
    expect(computeReadiness({ interviewScores: [80], prepScores: [70], habitComponent: 100 })).toEqual({
      interviewComponent: 80,
      prepComponent: 70,
      habitComponent: 100,
      readinessScore: 82,
      confidenceLevel: "HIGH",
    });
  });
});

describe("computeHabitWindowScore", () => {
  it("counts missed past scheduled days as 0 while leaving unlogged today open", () => {
    const score = computeHabitWindowScore(
      // 2026-12-14 Mon (1), 2026-12-15 Tue (2), 2026-12-16 Wed (3)
      [{ id: "h1", scheduledWeekdays: [1, 2, 3], createdDate: "2026-12-14" }],
      [{ habitId: "h1", localDate: "2026-12-14", completionRatio: 1 }],
      "2026-12-03",
      "2026-12-16",
      "2026-12-16",
    );
    // Dec 14 = 100, Dec 15 = 0 (missed), Dec 16 = open (not penalized mid-day) => mean = 50
    expect(score).toBe(50);
  });

  it("includes today when already logged and ignores unscheduled rest days", () => {
    const score = computeHabitWindowScore(
      [{ id: "h1", scheduledWeekdays: [1, 3], createdDate: "2026-12-14" }],
      [
        { habitId: "h1", localDate: "2026-12-14", completionRatio: 1 },
        { habitId: "h1", localDate: "2026-12-16", completionRatio: 0.5 },
      ],
      "2026-12-03",
      "2026-12-16",
      "2026-12-16",
    );
    // Dec 15 (Tue = 2) unscheduled; Dec 14 = 100, Dec 16 = 50 => mean = 75
    expect(score).toBe(75);
  });
});
