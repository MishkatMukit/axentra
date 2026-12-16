import { describe, expect, it } from "vitest";
import { computeCompletion } from "./rollup.js";

const day = { achievedValue: 0, targetValueSnapshot: 1, completedTimeBlocks: [] as string[], targetTimeBlocks: [] as string[] };

describe("computeCompletion", () => {
  it("BINARY is done at one check-in", () => {
    expect(computeCompletion({ ...day, trackingMode: "BINARY" })).toEqual({ completionRatio: 0, status: "MISSED" });
    expect(computeCompletion({ ...day, trackingMode: "BINARY", achievedValue: 2 })).toEqual({ completionRatio: 1, status: "COMPLETED" });
  });

  it("COUNT is achieved over the frozen target, capped at 1", () => {
    expect(computeCompletion({ ...day, trackingMode: "COUNT", achievedValue: 1, targetValueSnapshot: 4 })).toEqual({ completionRatio: 0.25, status: "PARTIAL" });
    expect(computeCompletion({ ...day, trackingMode: "COUNT", achievedValue: 9, targetValueSnapshot: 4 })).toEqual({ completionRatio: 1, status: "COMPLETED" });
  });

  it("DURATION_MINUTES uses the same formula", () => {
    expect(computeCompletion({ ...day, trackingMode: "DURATION_MINUTES", achievedValue: 45, targetValueSnapshot: 60 }).completionRatio).toBe(0.75);
  });

  it("TIME_BLOCKS counts only target blocks, once each", () => {
    const blocks = { ...day, trackingMode: "TIME_BLOCKS" as const, targetTimeBlocks: ["MORNING", "EVENING"] };
    expect(computeCompletion({ ...blocks, completedTimeBlocks: ["MORNING", "MORNING", "NIGHT"] })).toEqual({ completionRatio: 0.5, status: "PARTIAL" });
    expect(computeCompletion({ ...blocks, completedTimeBlocks: ["EVENING", "MORNING"] })).toEqual({ completionRatio: 1, status: "COMPLETED" });
    expect(computeCompletion({ ...blocks, completedTimeBlocks: ["NIGHT"] }).status).toBe("MISSED");
  });

  it("an undo back to zero is MISSED again", () => {
    expect(computeCompletion({ ...day, trackingMode: "COUNT", achievedValue: 0, targetValueSnapshot: 3 }).status).toBe("MISSED");
  });
});
