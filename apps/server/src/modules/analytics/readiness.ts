import type { ConfidenceLevel } from "@axentra/contracts";
import { DateTime } from "luxon";

export const READINESS_WINDOW_DAYS = 14;

export const READINESS_WEIGHTS = {
  interview: 0.45,
  prep: 0.3,
  habit: 0.25,
} as const;

export type CareerHabitInput = {
  id: string;
  scheduledWeekdays: number[];
  createdDate: string;
};

export type CareerHabitRollupInput = {
  habitId: string;
  localDate: string;
  completionRatio: number;
};

export type ReadinessCalculation = {
  interviewComponent: number | null;
  prepComponent: number | null;
  habitComponent: number | null;
  readinessScore: number;
  confidenceLevel: ConfidenceLevel;
};

const round1 = (value: number) => Math.round(value * 10) / 10;

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/**
 * Mean completionRatio * 100 across scheduled days of career-contributing habits in [from, to].
 * Unlogged past scheduled days score 0; unlogged today is omitted so mid-day checks don't penalize.
 */
export const computeHabitWindowScore = (
  habits: CareerHabitInput[],
  rollups: CareerHabitRollupInput[],
  from: string,
  to: string,
  today: string,
): number | null => {
  if (habits.length === 0) return null;

  const rollupByKey = new Map(rollups.map((r) => [`${r.habitId}:${r.localDate}`, r.completionRatio]));
  const dates: string[] = [];
  for (let d = DateTime.fromISO(from, { zone: "utc" }); d.toISODate()! <= to; d = d.plus({ days: 1 })) {
    dates.push(d.toISODate()!);
  }

  const samples: number[] = [];
  for (const habit of habits) {
    for (const date of dates) {
      if (date > today || date < habit.createdDate) continue;
      const weekday = DateTime.fromISO(date, { zone: "utc" }).weekday;
      if (!habit.scheduledWeekdays.includes(weekday)) continue;

      const ratio = rollupByKey.get(`${habit.id}:${date}`);
      if (ratio !== undefined) {
        samples.push(Math.max(0, Math.min(1, ratio)) * 100);
      } else if (date < today) {
        samples.push(0);
      }
    }
  }

  return samples.length > 0 ? round1(mean(samples)) : null;
};

/**
 * Spec section 5.7: re-normalizes weights over non-null components and sets LOW/MEDIUM/HIGH confidence.
 * Returns null only when zero components have activity in the 14-day window.
 */
export const computeReadiness = (input: {
  interviewScores: number[];
  prepScores: number[];
  habitComponent: number | null;
}): ReadinessCalculation | null => {
  const interviewComponent = input.interviewScores.length > 0 ? round1(mean(input.interviewScores)) : null;
  const prepComponent = input.prepScores.length > 0 ? round1(mean(input.prepScores)) : null;
  const habitComponent = input.habitComponent !== null ? round1(Math.max(0, Math.min(100, input.habitComponent))) : null;

  const candidates: Array<{ score: number | null; weight: number }> = [
    { score: interviewComponent, weight: READINESS_WEIGHTS.interview },
    { score: prepComponent, weight: READINESS_WEIGHTS.prep },
    { score: habitComponent, weight: READINESS_WEIGHTS.habit },
  ];
  const active = candidates.filter((entry): entry is { score: number; weight: number } => entry.score !== null);

  if (active.length === 0) return null;

  const weightSum = active.reduce((sum, entry) => sum + entry.weight, 0);
  const readinessScore = round1(active.reduce((sum, entry) => sum + (entry.weight / weightSum) * entry.score, 0));
  const confidenceLevel: ConfidenceLevel = active.length === 3 ? "HIGH" : active.length === 2 ? "MEDIUM" : "LOW";

  return {
    interviewComponent,
    prepComponent,
    habitComponent,
    readinessScore,
    confidenceLevel,
  };
};
