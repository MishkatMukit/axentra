import type { DayStatus, MatrixHabit } from "@axentra/contracts";
import { DateTime } from "luxon";

type HabitInput = { id: string; scheduledWeekdays: number[]; weeklyTargetDays: number; createdDate: string };
type RollupInput = { habitId: string; localDate: string; status: DayStatus; completionRatio: number };

export const dateRange = (from: string, to: string) => {
  const days: string[] = [];
  for (let d = DateTime.fromISO(from, { zone: "utc" }); d.toISODate()! <= to; d = d.plus({ days: 1 })) days.push(d.toISODate()!);
  return days;
};

// Streak rules: COMPLETED extends a streak, rest days (unscheduled, no activity) are neutral,
// anything else breaks it. Today is also neutral until it is completed: the day isn't over.
const isCompleted = (status: DayStatus | null) => status === "COMPLETED";
const isNeutral = (status: DayStatus | null) => status === "SKIPPED_REST_DAY" || status === null;

export const computeMatrixRow = (
  habit: HabitInput,
  rollups: RollupInput[],
  from: string,
  to: string,
  today: string,
): Pick<MatrixHabit, "days" | "currentStreak" | "longestStreak" | "weeks"> => {
  const byDate = new Map(rollups.filter((r) => r.habitId === habit.id).map((r) => [r.localDate, r]));

  const days = dateRange(from, to).map((date) => {
    const rollup = byDate.get(date);
    if (rollup) return { date, status: rollup.status, ratio: rollup.completionRatio };
    if (date > today || date < habit.createdDate) return { date, status: null, ratio: 0 };
    const scheduled = habit.scheduledWeekdays.includes(DateTime.fromISO(date, { zone: "utc" }).weekday);
    // Only past scheduled days count as missed; today without activity is still open
    const status: DayStatus | null = !scheduled ? "SKIPPED_REST_DAY" : date === today ? null : "MISSED";
    return { date, status, ratio: 0 };
  });

  let longestStreak = 0;
  let run = 0;
  for (const d of days) {
    if (isCompleted(d.status)) longestStreak = Math.max(longestStreak, ++run);
    else if (!isNeutral(d.status) && d.date !== today) run = 0;
  }

  let currentStreak = 0;
  for (const d of [...days].reverse()) {
    if (d.date > today) continue;
    if (isCompleted(d.status)) currentStreak++;
    else if (!isNeutral(d.status) && d.date !== today) break;
  }

  const weeks = new Map<string, number>();
  for (const d of days) {
    const weekStart = DateTime.fromISO(d.date, { zone: "utc" }).startOf("week").toISODate()!;
    weeks.set(weekStart, (weeks.get(weekStart) ?? 0) + (d.status === "COMPLETED" ? 1 : 0));
  }

  return {
    days,
    currentStreak,
    longestStreak,
    weeks: [...weeks].map(([weekStart, completedDays]) => ({
      weekStart,
      completedDays,
      targetDays: habit.weeklyTargetDays,
      met: completedDays >= habit.weeklyTargetDays,
    })),
  };
};
