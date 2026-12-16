import type { SchedulePreferences } from "@axentra/contracts";
import { DateTime } from "luxon";

// Spec section 5.6: the habit day a moment belongs to, in the user's zone, with late-night rollover.
// Compares the wall-clock hour rather than subtracting elapsed hours, so DST days roll over at the
// cutoff the user sees on their clock (04:30 on a spring-forward morning is still "today").
export const resolveLocalDate = (at: Date, { timezone, dayCutoffHour }: SchedulePreferences): string => {
  const local = DateTime.fromJSDate(at, { zone: timezone });
  if (!local.isValid) throw new Error(`Invalid time zone: ${timezone}`);
  return (local.hour < dayCutoffHour ? local.minus({ days: 1 }) : local).toISODate()!;
};

// ISO weekday (1 = Monday) of a YYYY-MM-DD habit day
export const isoWeekday = (localDate: string) => DateTime.fromISO(localDate, { zone: "utc" }).weekday;
