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

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      aria-hidden
      className="grid w-max grid-flow-col grid-rows-7 gap-1"
    >
      {padded.map((d, i) =>
        d ? (
          <span key={d.date} title={`${d.date}: ${d.status ? STATUS_NAME[d.status] : "no data"}`}>
            <Cell status={d.status ?? "OPEN"} />
          </span>
        ) : (
          <span key={`pad-${i}`} />
        ),
      )}
    </motion.div>
  );
}
