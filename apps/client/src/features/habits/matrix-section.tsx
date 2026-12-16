"use client";

import type { Matrix } from "@axentra/contracts";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ActivityGrid } from "@/components/motion/activity-grid";
import { api } from "@/lib/api";

// Count each checked-in habit once per day so marking one habit done increases check-ins by 1.
const WEIGHT = { COMPLETED: 1, PARTIAL: 1, MISSED: 0, SKIPPED_REST_DAY: 0 } as const;


/** 12-week consistency view under today's check-ins: one Motion Brew ActivityGrid summing all habits. */
export function MatrixSection() {
  const matrix = useQuery({ queryKey: ["habits", "matrix"], queryFn: () => api<Matrix>("/habits/matrix") });

  if (matrix.isPending) {
    return <div role="status" aria-label="Loading matrix" className="h-72 animate-pulse rounded-lg bg-border/60" />;
  }
  if (matrix.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
        <p className="text-[15px]">Could not load the matrix: {matrix.error.message}</p>
        <Button variant="secondary" onClick={() => matrix.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  const { habits, today } = matrix.data;
  if (habits.length === 0) return null;

  const endDate = new Date(`${today}T12:00:00`);
  const series = (row: (typeof habits)[number]) =>
    row.days.filter((d) => d.date <= today).map((d) => (d.status ? WEIGHT[d.status] : 0));
  const perHabit = habits.map(series);
  // Rows can start on different dates; right-align to "today" so the sums line up.
  const longest = Math.max(...perHabit.map((s) => s.length));
  const pad = (s: number[]) => [...Array<number>(longest - s.length).fill(0), ...s];
  const total = Array.from({ length: longest }, (_, i) => perHabit.reduce((sum, s) => sum + (pad(s)[i] ?? 0), 0));

  // Pad to a full year so the grid spans the card; weeks before tracking began stay empty.
  const year = [...Array<number>(Math.max(0, 53 * 7 - total.length)).fill(0), ...total];

  return <ActivityGrid title="Habit check-ins" unit="check-in" palette="mint" endDate={endDate} data={year} />;
}
