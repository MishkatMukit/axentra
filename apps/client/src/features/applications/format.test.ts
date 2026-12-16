import { describe, expect, it } from "vitest";
import { buildApplicationsCsv, computeStatusCounts, formatRelativeDays } from "./format";

describe("applications table formatting", () => {
  it("formats relative application ages cleanly", () => {
    const now = new Date("2026-12-16T12:00:00Z");
    expect(formatRelativeDays("2026-12-16", now)).toBe("Today");
    expect(formatRelativeDays("2026-12-15", now)).toBe("Yesterday");
    expect(formatRelativeDays("2026-12-12", now)).toBe("4 days ago");
    expect(formatRelativeDays("2026-12-01", now)).toBe("2 weeks ago");
  });

  it("aggregates status counts and builds CSV rows safely", () => {
    const apps = [
      {
        id: "1",
        companyName: "Acme",
        position: "Backend Engineer",
        status: "APPLIED" as const,
        appliedDate: "2026-12-10",
        jobType: "FULL_TIME" as const,
        workMode: "REMOTE" as const,
        location: "Remote",
        jobUrl: null,
        salaryRange: null,
        hasJobDescription: true,
        notes: null,
        resumeVersionId: null,
        createdAt: "2026-12-10T00:00:00Z",
        updatedAt: "2026-12-10T00:00:00Z",
      },
      {
        id: "2",
        companyName: "=BadCorp",
        position: "Staff Engineer",
        status: "OFFER" as const,
        appliedDate: "2026-12-01",
        jobType: "CONTRACT" as const,
        workMode: "HYBRID" as const,
        location: "NYC",
        jobUrl: null,
        salaryRange: "$180k",
        hasJobDescription: false,
        notes: null,
        resumeVersionId: null,
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
    ];

    const counts = computeStatusCounts(apps, 2);
    expect(counts[""]).toBe(2);
    expect(counts.APPLIED).toBe(1);
    expect(counts.OFFER).toBe(1);

    const csv = buildApplicationsCsv(apps);
    expect(csv).toContain("Acme,Backend Engineer,Applied,2026-12-10,Full-time,Remote,Remote,,Yes");
    expect(csv).toContain("'=BadCorp,Staff Engineer,Offer,2026-12-01,Contract,Hybrid,NYC,$180k,No");
  });
});
