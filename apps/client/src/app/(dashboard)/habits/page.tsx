"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToday } from "@/features/habits/api";
import { CreateHabit } from "@/features/habits/create-habit";
import { HabitsNav } from "@/features/habits/habits-nav";
import { TodayHabitRow } from "@/features/habits/today-habit";

const longDate = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

export default function HabitsTodayPage() {
  const today = useToday();
  const [creating, setCreating] = useState(false);

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">Today</h1>
          {/* The habit day, which may still be "yesterday" after midnight until the cutoff */}
          {today.data && <p className="text-[13px] text-text-muted">{longDate(today.data.localDate)}</p>}
        </div>
        <div className="flex items-center gap-3">
          <HabitsNav />
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden className="size-4" /> New habit
          </Button>
        </div>
      </div>

      {today.isPending ? (
        <div role="status" aria-label="Loading habits" className="flex flex-col gap-2">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg bg-border/60" />
          ))}
        </div>
      ) : today.isError ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
          <p className="text-[15px]">Could not load today&apos;s habits: {today.error.message}</p>
          <Button variant="secondary" onClick={() => today.refetch()}>
            Try again
          </Button>
        </div>
      ) : today.data.habits.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-semibold">Start with one habit</h2>
          <p className="text-[15px] text-text-muted">Pick something you can do daily, like two practice problems or 30 minutes of system design reading.</p>
          <Button onClick={() => setCreating(true)}>Add a habit</Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {today.data.habits.map((entry) => (
            <TodayHabitRow key={entry.habit.id} entry={entry} />
          ))}
        </ul>
      )}

      <Dialog open={creating} onClose={() => setCreating(false)} title="New habit">
        <CreateHabit onDone={() => setCreating(false)} />
      </Dialog>
    </div>
  );
}
