"use client";

import type { Matrix } from "@axentra/contracts";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ActivityGrid, Cell, LEGEND, statusName } from "@/features/habits/activity-grid";
import { HabitsNav } from "@/features/habits/habits-nav";
import { api } from "@/lib/api";

export default function HabitMatrixPage() {
  const matrix = useQuery({ queryKey: ["habits", "matrix"], queryFn: () => api<Matrix>("/habits/matrix") });

  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">Habits</h1>
        <HabitsNav />
      </div>

      <ul aria-label="Legend" className="flex flex-wrap gap-4 text-[12px] text-text-muted">
        {LEGEND.map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <Cell status={s} />
            {s === "OPEN" ? "no data" : statusName(s)}
          </li>
        ))}
      </ul>

      {matrix.isPending ? (
        <div role="status" aria-label="Loading matrix" className="h-64 animate-pulse rounded-lg bg-border/60" />
      ) : matrix.isError ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
          <p className="text-[15px]">Could not load the matrix: {matrix.error.message}</p>
          <Button variant="secondary" onClick={() => matrix.refetch()}>
            Try again
          </Button>
        </div>
      ) : matrix.data.habits.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface p-6 text-[15px] text-text-muted">
          No habits yet.{" "}
          <Link href="/habits" className="font-medium text-mint-700 underline-offset-2 hover:underline">
            Add one on the Today page
          </Link>
          .
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {matrix.data.habits.map((row) => {
            const thisWeek = row.weeks.at(-1);
            return (
              <li key={row.habit.id} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-medium">{row.habit.name}</h2>
                  <p className="text-[13px] tabular-nums text-text-muted">
                    Streak {row.currentStreak} · Best {row.longestStreak}
                    {thisWeek && ` · This week ${thisWeek.completedDays}/${thisWeek.targetDays}`}
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <ActivityGrid row={row} />
                </div>
                {/* Text alternative to the grid (frontend-design.md section 7) */}
                <details className="text-[13px]">
                  <summary className="cursor-pointer text-text-muted">Show as table</summary>
                  <table className="mt-2 text-left">
                    <thead className="text-text-muted">
                      <tr>
                        <th scope="col" className="pr-4 font-medium">Week of</th>
                        <th scope="col" className="pr-4 font-medium">Days done</th>
                        <th scope="col" className="font-medium">Goal met</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {row.weeks.map((w) => (
                        <tr key={w.weekStart}>
                          <td className="pr-4">{w.weekStart}</td>
                          <td className="pr-4">
                            {w.completedDays} / {w.targetDays}
                          </td>
                          <td>{w.met ? "Yes" : "No"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
