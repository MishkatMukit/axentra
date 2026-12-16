"use client";

import type { DayStatus, MatrixHabit } from "@axentra/contracts";
import { motion, useReducedMotion } from "motion/react";

// Status tokens plus a distinct shape per status, so color is never the only signal (frontend-design.md section 7)
const CELL: Record<DayStatus | "OPEN", string> = {
  COMPLETED: "bg-status-success",
  PARTIAL: "bg-status-success/20 border border-status-success [background-image:linear-gradient(to_top,var(--color-status-success)_50%,transparent_50%)]",
  MISSED: "border border-status-danger/50 bg-status-danger/10",
  SKIPPED_REST_DAY: "border border-dashed border-border",
  OPEN: "bg-transparent",
};

const STATUS_NAME: Record<DayStatus, string> = { COMPLETED: "done", PARTIAL: "partial", MISSED: "missed", SKIPPED_REST_DAY: "rest day" };

export const LEGEND: (DayStatus | "OPEN")[] = ["COMPLETED", "PARTIAL", "MISSED", "SKIPPED_REST_DAY"];
export const Cell = ({ status }: { status: DayStatus | "OPEN" }) => <span aria-hidden className={`block size-3.5 rounded-sm ${CELL[status]}`} />;
export const statusName = (s: DayStatus) => STATUS_NAME[s];

// Weeks as columns, Monday..Sunday as rows, like a contribution graph
export function ActivityGrid({ row }: { row: MatrixHabit }) {
  const reduceMotion = useReducedMotion();
  const firstWeekday = new Date(`${row.days[0]!.date}T00:00:00Z`).getUTCDay() || 7;
  const padded = [...Array.from({ length: firstWeekday - 1 }, () => null), ...row.days];
  const firstDate = row.days[0]?.date;
  const lastDate = row.days.at(-1)?.date;
  const completedCount = row.days.filter((day) => day.status === "COMPLETED").length;
  const partialCount = row.days.filter((day) => day.status === "PARTIAL").length;
  const missedCount = row.days.filter((day) => day.status === "MISSED").length;
  const ariaLabel = `${row.habit.name}: ${completedCount} complete, ${partialCount} partial, ${missedCount} missed${firstDate && lastDate ? `, from ${firstDate} to ${lastDate}` : ""}`;

  return (
    <div>
      <div aria-hidden className="mb-1 grid grid-cols-[28px_1fr] text-[9px] text-text-muted">
        <span />
        <div className="grid grid-flow-col gap-1" style={{ gridTemplateColumns: `repeat(${Math.ceil(padded.length / 7)}, 12px)` }}>
          {Array.from({ length: Math.ceil(padded.length / 7) }, (_, weekIndex) => {
            const weekStartIndex = weekIndex * 7;
            const day = padded[weekStartIndex];
            if (!day) return <span key={`month-${weekIndex}`} />;
            const date = new Date(`${day.date}T12:00:00Z`);
            const showMonth = weekIndex === 0 || date.getUTCDate() <= 7;
            return (
              <span key={day.date} className="w-12">
                {showMonth ? date.toLocaleDateString(undefined, { month: "short", timeZone: "UTC" }) : ""}
              </span>
            );
          })}
        </div>
      </div>
      <motion.div
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        role="img"
        aria-label={ariaLabel}
        className="grid grid-cols-[28px_1fr] items-start"
      >
        <div aria-hidden className="grid grid-rows-7 gap-1 pr-1 text-[9px] leading-[12px] text-text-muted">
          {["M", "", "W", "", "F", "", "S"].map((label, i) => (
            <span key={i}>{label}</span>
          ))}
        </div>
        <div aria-hidden className="grid w-max grid-flow-col grid-rows-7 gap-1">
          {padded.map((day, i) =>
            day ? (
              <span key={day.date} title={`${day.date}: ${day.status ? STATUS_NAME[day.status] : "no data"}`}>
                <Cell status={day.status ?? "OPEN"} />
              </span>
            ) : (
              <span key={`pad-${i}`} />
            ),
          )}
        </div>
      </motion.div>
    </div>
  );
}
