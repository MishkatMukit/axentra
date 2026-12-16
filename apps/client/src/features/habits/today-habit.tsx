"use client";

import type { TimeBlock, TodayHabit } from "@axentra/contracts";
import { Archive, Check, Minus, Plus } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { useArchiveHabit, useCheckIn, useUndoCheckIn } from "./api";

const BLOCK_LABEL: Record<TimeBlock, string> = { MORNING: "Morning", AFTERNOON: "Afternoon", EVENING: "Evening", NIGHT: "Night" };
const STATUS_TEXT = { MISSED: "Not started", PARTIAL: "In progress", COMPLETED: "Done", SKIPPED_REST_DAY: "Rest day" } as const;

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

// Small confirmation pop when a value changes (frontend-design.md section 5: motion as feedback)
const Pop = ({ value, children }: { value: string | number; children: React.ReactNode }) => (
  <motion.span key={value} initial={{ scale: 0.85, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.18, ease: "easeOut" }} className="inline-block">
    {children}
  </motion.span>
);

export function TodayHabitRow({ entry }: { entry: TodayHabit }) {
  const { habit, checkIns, rollup, scheduledToday } = entry;
  const checkIn = useCheckIn();
  const undo = useUndoCheckIn();
  const archive = useArchiveHabit();

  const achieved = checkIns.reduce((sum, c) => sum + c.valueDelta, 0);
  const last = checkIns.at(-1);
  const add = (extra: { valueDelta?: number; timeBlock?: TimeBlock } = {}) => checkIn.mutate({ habitId: habit.id, key: crypto.randomUUID(), ...extra });
  const remove = (id: string) => !id.startsWith("pending-") && undo.mutate({ habitId: habit.id, checkInId: id });
  const busy = checkIn.isPending || undo.isPending;
  const status = rollup?.status ?? (scheduledToday ? "MISSED" : "SKIPPED_REST_DAY");

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-medium">
          {habit.name}
          {!scheduledToday && <span className="rounded-sm bg-surface-muted px-1.5 text-[12px] font-normal text-text-muted">Not scheduled today</span>}
        </p>
        <p className="text-[13px] text-text-muted">
          <span className="sr-only">Status: </span>
          {STATUS_TEXT[status]}
          {checkIns.length > 0 && <> · {checkIns.map((c) => time(c.occurredAt) + (c.timeBlock && habit.trackingMode === "TIME_BLOCKS" ? ` ${BLOCK_LABEL[c.timeBlock]}` : "")).join(", ")}</>}
        </p>
        {(checkIn.isError || undo.isError) && (
          <p role="alert" className="text-[13px] text-status-danger">
            Not saved: {(checkIn.error ?? undo.error)?.message}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {habit.trackingMode === "BINARY" && (
          <Button
            variant={achieved >= 1 ? "primary" : "secondary"}
            size="sm"
            aria-pressed={achieved >= 1}
            disabled={busy}
            onClick={() => (achieved >= 1 && last ? remove(last.id) : add())}
          >
            <Check aria-hidden className="size-4" /> {achieved >= 1 ? "Done" : "Mark done"}
          </Button>
        )}

        {(habit.trackingMode === "COUNT" || habit.trackingMode === "DURATION_MINUTES") && (
          <>
            <Button variant="ghost" size="sm" aria-label={`Undo last ${habit.name} check-in`} disabled={busy || !last} onClick={() => last && remove(last.id)}>
              <Minus aria-hidden className="size-4" />
            </Button>
            <span className="min-w-20 text-center text-[15px] tabular-nums" aria-live="polite">
              <Pop value={achieved}>{achieved}</Pop> / {habit.targetValue} {habit.unitLabel}
            </span>
            {habit.trackingMode === "COUNT" ? (
              <Button variant="secondary" size="sm" aria-label={`Add one to ${habit.name}`} disabled={busy} onClick={() => add({ valueDelta: 1 })}>
                <Plus aria-hidden className="size-4" />
              </Button>
            ) : (
              [15, 30, 60].map((m) => (
                <Button key={m} variant="secondary" size="sm" disabled={busy} onClick={() => add({ valueDelta: m })}>
                  +{m}m
                </Button>
              ))
            )}
          </>
        )}

        {habit.trackingMode === "TIME_BLOCKS" &&
          habit.targetTimeBlocks.map((block) => {
            const done = checkIns.find((c) => c.timeBlock === block);
            return (
              <Button key={block} variant={done ? "primary" : "secondary"} size="sm" aria-pressed={Boolean(done)} disabled={busy} onClick={() => (done ? remove(done.id) : add({ timeBlock: block }))}>
                {BLOCK_LABEL[block]}
              </Button>
            );
          })}

        <Button variant="ghost" size="sm" aria-label={`Archive ${habit.name}`} disabled={archive.isPending} onClick={() => archive.mutate(habit.id)}>
          <Archive aria-hidden className="size-4" />
        </Button>
      </div>
    </li>
  );
}
