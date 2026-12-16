import { describe, expect, it } from "vitest";
import { CreateHabitSchema } from "./habits.ts";

const base = { name: "Deep work", category: "CAREER" };

describe("CreateHabitSchema per tracking mode", () => {
  it("BINARY forces a target of 1 and drops blocks and units", () => {
    expect(CreateHabitSchema.parse({ ...base, trackingMode: "BINARY", targetValue: 5, unitLabel: "x", targetTimeBlocks: ["MORNING"] }))
      .toMatchObject({ targetValue: 1, targetTimeBlocks: [], unitLabel: null });
  });

  it("COUNT keeps its target and unit", () => {
    expect(CreateHabitSchema.parse({ ...base, trackingMode: "COUNT", targetValue: 3, unitLabel: "problems" }))
      .toMatchObject({ targetValue: 3, unitLabel: "problems" });
  });

  it("DURATION_MINUTES uses minutes", () => {
    expect(CreateHabitSchema.parse({ ...base, trackingMode: "DURATION_MINUTES", targetValue: 90 })).toMatchObject({ targetValue: 90, unitLabel: "min" });
  });

  it("TIME_BLOCKS requires blocks and targets their count", () => {
    expect(CreateHabitSchema.safeParse({ ...base, trackingMode: "TIME_BLOCKS" }).error?.issues[0]?.message).toBe("At least one time block is required");
    expect(CreateHabitSchema.parse({ ...base, trackingMode: "TIME_BLOCKS", targetTimeBlocks: ["MORNING", "NIGHT", "MORNING"] }))
      .toMatchObject({ targetValue: 2, targetTimeBlocks: ["MORNING", "NIGHT"] });
  });

  it("keeps the weekly goal within the scheduled days and sorts them", () => {
    expect(CreateHabitSchema.safeParse({ ...base, trackingMode: "BINARY", scheduledWeekdays: [1, 3], weeklyTargetDays: 3 }).success).toBe(false);
    expect(CreateHabitSchema.parse({ ...base, trackingMode: "BINARY", scheduledWeekdays: [5, 1, 3] })).toMatchObject({ scheduledWeekdays: [1, 3, 5], weeklyTargetDays: 3 });
    expect(CreateHabitSchema.parse({ ...base, trackingMode: "BINARY" }).weeklyTargetDays).toBe(6);
  });

  it("rejects a zero target and an 8th weekday", () => {
    expect(CreateHabitSchema.safeParse({ ...base, trackingMode: "COUNT", targetValue: 0 }).success).toBe(false);
    expect(CreateHabitSchema.safeParse({ ...base, trackingMode: "BINARY", scheduledWeekdays: [8] }).success).toBe(false);
  });
});
