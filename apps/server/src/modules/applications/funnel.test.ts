import type { JobStatus } from "@axentra/contracts";
import { describe, expect, it } from "vitest";
import { computeFunnel, type FunnelInput } from "./funnel.js";

const NOW = new Date("2026-12-16T12:00:00Z");
const day = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

// Steps are [status, daysAgo], oldest first; the last step is the current status
const app = (...steps: [JobStatus, number][]): FunnelInput[number] => ({
  status: steps.at(-1)![0],
  history: steps.map(([toStatus, ago]) => ({ toStatus, changedAt: day(ago) })),
});

describe("computeFunnel", () => {
  const seeded: FunnelInput = [
    app(["APPLIED", 40], ["SCREENING", 30], ["TECHNICAL_INTERVIEW", 20], ["OFFER", 10]),
    app(["APPLIED", 30], ["SCREENING", 26], ["REJECTED", 20]),
    app(["APPLIED", 25]), // silent for 25 days: ghosted
    app(["APPLIED", 5]), // recent: not ghosted
    app(["SAVED", 3]), // never applied
  ];

  it("counts current stages", () => {
    const f = computeFunnel(seeded, NOW);
    expect(f.total).toBe(5);
    expect(f.stageCounts).toMatchObject({ APPLIED: 2, OFFER: 1, REJECTED: 1, SAVED: 1, SCREENING: 0 });
  });

  it("computes stage conversion from history, not current status", () => {
    // 4 applied, 2 reached screening, 1 reached technical, 1 offer
    expect(computeFunnel(seeded, NOW).conversion).toEqual({ appliedToScreening: 0.5, screeningToTechnical: 0.5, technicalToOffer: 1 });
  });

  it("takes the median days spent in each completed stage", () => {
    // APPLIED stays: 10 and 4 days -> 7; SCREENING stays: 10 and 6 -> 8; TECHNICAL: 10
    expect(computeFunnel(seeded, NOW).medianDaysInStage).toEqual({ APPLIED: 7, SCREENING: 8, TECHNICAL_INTERVIEW: 10 });
  });

  it("flags applications stuck in APPLIED for more than 21 days as ghosted", () => {
    expect(computeFunnel(seeded, NOW).ghosted).toBe(1);
  });

  it("counts a skipped stage as reached when a deeper one was hit", () => {
    const f = computeFunnel([app(["APPLIED", 10], ["FINAL_INTERVIEW", 5])], NOW);
    expect(f.conversion).toEqual({ appliedToScreening: 1, screeningToTechnical: 1, technicalToOffer: 0 });
  });

  it("returns null rates with no data", () => {
    expect(computeFunnel([], NOW).conversion).toEqual({ appliedToScreening: null, screeningToTechnical: null, technicalToOffer: null });
  });
});
