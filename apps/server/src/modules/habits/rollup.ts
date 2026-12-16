import type { DayStatus, TrackingMode } from "@axentra/contracts";

type RollupInput = {
  trackingMode: TrackingMode;
  achievedValue: number;
  targetValueSnapshot: number;
  completedTimeBlocks: string[];
  targetTimeBlocks: string[];
};

// Spec section 5.6: completion ratio r in [0, 1] and its status
export const computeCompletion = (day: RollupInput): { completionRatio: number; status: DayStatus } => {
  let r: number;
  switch (day.trackingMode) {
    case "BINARY":
      r = day.achievedValue >= 1 ? 1 : 0;
      break;
    case "COUNT":
    case "DURATION_MINUTES":
      r = Math.min(1, day.achievedValue / Math.max(1, day.targetValueSnapshot));
      break;
    case "TIME_BLOCKS": {
      const target = new Set(day.targetTimeBlocks);
      const hit = new Set(day.completedTimeBlocks.filter((b) => target.has(b))).size;
      r = target.size ? Math.min(1, hit / target.size) : 0;
      break;
    }
  }
  return { completionRatio: r, status: r === 0 ? "MISSED" : r < 1 ? "PARTIAL" : "COMPLETED" };
};
