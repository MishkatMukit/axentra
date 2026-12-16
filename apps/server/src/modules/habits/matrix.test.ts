import type { DayStatus } from "@axentra/contracts";
import { describe, expect, it } from "vitest";
import { computeMatrixRow, dateRange } from "./matrix.js";

// Week of Mon 2026-12-07 .. Sun 2026-12-13, then Mon 2026-12-14 .. (today = Wed 2026-12-16)
const weekdaysOnly = { id: "h1", scheduledWeekdays: [1, 2, 3, 4, 5], weeklyTargetDays: 4, createdDate: "2026-12-01" };
const done = (localDate: string, status: DayStatus = "COMPLETED") => ({ habitId: "h1", localDate, status, completionRatio: status === "COMPLETED" ? 1 : 0.5 });

describe("computeMatrixRow", () => {
  it("fills missed and rest days and leaves future days empty", () => {
    const row = computeMatrixRow(weekdaysOnly, [done("2026-12-14")], "2026-12-12", "2026-12-18", "2026-12-16");

    expect(row.days.map((d) => d.status)).toEqual([
      "SKIPPED_REST_DAY", // Sat 12
      "SKIPPED_REST_DAY", // Sun 13
      "COMPLETED", // Mon 14
      "MISSED", // Tue 15
      null, // Wed 16 = today, nothing yet
      null, // Thu 17 future
      null, // Fri 18 future
    ]);
  });

  it("does not let weekends break a streak", () => {
    const rollups = ["2026-12-10", "2026-12-11", "2026-12-14", "2026-12-15"].map((d) => done(d));
    const row = computeMatrixRow(weekdaysOnly, rollups, "2026-12-07", "2026-12-16", "2026-12-16");

    // Thu, Fri, (weekend), Mon, Tue = 4; today is still open
    expect(row.currentStreak).toBe(4);
    expect(row.longestStreak).toBe(4);
  });

  it("breaks the current streak on a missed day and a partial day", () => {
    const row = computeMatrixRow(weekdaysOnly, [done("2026-12-11"), done("2026-12-14", "PARTIAL"), done("2026-12-15")], "2026-12-07", "2026-12-16", "2026-12-16");

    expect(row.currentStreak).toBe(1);
  });

  it("counts today once it is completed", () => {
    const row = computeMatrixRow(weekdaysOnly, [done("2026-12-15"), done("2026-12-16")], "2026-12-14", "2026-12-16", "2026-12-16");
    expect(row.currentStreak).toBe(2);
  });

  it("scores weekly goals per ISO week", () => {
    const rollups = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-14"].map((d) => done(d));
    const row = computeMatrixRow(weekdaysOnly, rollups, "2026-12-07", "2026-12-16", "2026-12-16");

    expect(row.weeks).toEqual([
      { weekStart: "2026-12-07", completedDays: 4, targetDays: 4, met: true },
      { weekStart: "2026-12-14", completedDays: 1, targetDays: 4, met: false },
    ]);
  });

  it("leaves days before the habit existed empty", () => {
    const row = computeMatrixRow({ ...weekdaysOnly, createdDate: "2026-12-15" }, [], "2026-12-14", "2026-12-15", "2026-12-16");
    expect(row.days.map((d) => d.status)).toEqual([null, "MISSED"]);
  });
});

describe("dateRange", () => {
  it("is inclusive", () => {
    expect(dateRange("2026-02-27", "2026-03-01")).toEqual(["2026-02-27", "2026-02-28", "2026-03-01"]);
  });
});
