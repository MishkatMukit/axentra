"use client";

import type { ReadinessResponse, ReadinessSnapshot } from "@axentra/contracts";
import { BarChart3, Table } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CONFIDENCE_META, computeWeightedContributions, formatShortDay } from "./format";
import type { ReadinessSeriesKey } from "./kpi-strip";

const GAUGE_RADIUS = 44;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

const SERIES_META: Record<ReadinessSeriesKey, { label: string; unit: string; colorClass: string }> = {
  readiness: { label: "Readiness blend", unit: "pts", colorClass: "bg-mint-500" },
  interview: { label: "Mock interviews (45%)", unit: "pts", colorClass: "bg-status-info" },
  prep: { label: "Prep drills (30%)", unit: "pts", colorClass: "bg-mint-700" },
  habit: { label: "Career habits (25%)", unit: "%", colorClass: "bg-status-warning" },
};

const valueForSeries = (row: ReadinessSnapshot, key: ReadinessSeriesKey): number | null => {
  if (key === "readiness") return row.readinessScore;
  if (key === "interview") return row.interviewComponent;
  if (key === "prep") return row.prepComponent;
  return row.habitComponent;
};

function GoalGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const offset = GAUGE_CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
      <svg viewBox="0 0 108 108" className="h-28 w-28 -rotate-90" aria-hidden="true">
        <circle cx="54" cy="54" r={GAUGE_RADIUS} fill="none" stroke="var(--color-border)" strokeWidth="9" />
        <motion.circle
          cx="54"
          cy="54"
          r={GAUGE_RADIUS}
          fill="none"
          stroke="var(--color-mint-500)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={GAUGE_CIRCUMFERENCE}
          initial={{ strokeDashoffset: GAUGE_CIRCUMFERENCE }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-2xl font-semibold tracking-tight tabular-nums text-ink-950">{Math.round(clamped)}</span>
        <span className="text-[11px] font-medium text-text-muted">/ 100</span>
      </div>
    </div>
  );
}

export function ReadinessCard({
  days,
  focus,
  readiness,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: {
  days: number;
  focus: ReadinessSeriesKey;
  readiness?: ReadinessResponse;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}) {
  const [showTable, setShowTable] = useState(false);
  const [activeDate, setActiveDate] = useState<string | null>(null);

  const current = readiness?.current ?? null;
  const history = readiness?.history ?? [];
  const activeSnapshot = history.find((h) => h.snapshotDate === activeDate) ?? history.at(-1) ?? null;
  const confidence = current ? CONFIDENCE_META[current.confidenceLevel] : null;
  const seriesInfo = SERIES_META[focus];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <section
        aria-labelledby="readiness-chart-title"
        className="rounded-lg border border-border bg-surface p-5 lg:col-span-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-4 w-1 rounded-full bg-mint-500" aria-hidden="true" />
            <div>
              <h2 id="readiness-chart-title" className="font-display text-[15px] font-semibold text-ink-950">
                {seriesInfo.label} over time
              </h2>
              <p className="text-[12px] text-text-muted">Grouped by daily snapshot · Trailing 14-day rolling score</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-[12px] text-text-muted sm:inline">
              {focus === "readiness" ? "Stacked by active pillar" : "Filtered component"}
            </span>
            {history.length > 0 && (
              <button
                type="button"
                aria-pressed={showTable}
                onClick={() => setShowTable((v) => !v)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-[12px] font-medium text-text-muted transition-colors hover:bg-surface-muted hover:text-ink-950"
              >
                {showTable ? <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" /> : <Table className="h-3.5 w-3.5" aria-hidden="true" />}
                {showTable ? "Chart" : "Table"}
              </button>
            )}
          </div>
        </div>

        {isPending ? (
          <div role="status" aria-label="Loading readiness chart" className="mt-5 h-52 animate-pulse rounded-md bg-surface-muted" />
        ) : isError ? (
          <div role="alert" className="mt-4 flex items-center gap-3 text-[13px] text-status-danger">
            Could not load readiness history: {errorMessage}
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Retry
            </Button>
          </div>
        ) : !current ? (
          <div className="mt-5 rounded-md border border-dashed border-border bg-surface-muted/40 p-6">
            <p className="text-[13px] text-text-muted">
              Your trajectory starts after your first graded{" "}
              <Link href="/prep" className="font-medium text-mint-700 underline-offset-2 hover:underline">
                prep drill
              </Link>
              ,{" "}
              <Link href="/interviews" className="font-medium text-mint-700 underline-offset-2 hover:underline">
                voice interview
              </Link>
              , or{" "}
              <Link href="/habits" className="font-medium text-mint-700 underline-offset-2 hover:underline">
                career habit check-in
              </Link>
              . Cold-start scoring automatically re-normalizes weights across active signals.
            </p>
          </div>
        ) : showTable || history.length === 0 ? (
          history.length === 0 ? (
            <p className="mt-5 text-[13px] text-text-muted">No snapshots recorded inside the last {days} days.</p>
          ) : (
            <div className="mt-4 max-h-56 overflow-y-auto rounded-md border border-border">
              <table className="w-full text-left text-[12px]">
                <thead className="bg-surface-muted text-text-muted">
                  <tr>
                    <th className="px-3 py-2 font-medium">Date</th>
                    <th className="px-3 py-2 font-medium">Readiness</th>
                    <th className="px-3 py-2 font-medium">Interviews</th>
                    <th className="px-3 py-2 font-medium">Prep</th>
                    <th className="px-3 py-2 font-medium">Habits</th>
                    <th className="px-3 py-2 font-medium">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {[...history].reverse().map((row) => (
                    <tr key={row.snapshotDate}>
                      <td className="px-3 py-2">{row.snapshotDate}</td>
                      <td className="px-3 py-2 font-semibold text-ink-950">{row.readinessScore.toFixed(1)}</td>
                      <td className="px-3 py-2">{row.interviewComponent === null ? "–" : row.interviewComponent.toFixed(1)}</td>
                      <td className="px-3 py-2">{row.prepComponent === null ? "–" : row.prepComponent.toFixed(1)}</td>
                      <td className="px-3 py-2">{row.habitComponent === null ? "–" : row.habitComponent.toFixed(1)}</td>
                      <td className="px-3 py-2">{row.confidenceLevel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="mt-5 flex flex-col gap-3">
            {activeSnapshot && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-ink-950 px-3.5 py-2.5 text-white">
                <div className="flex items-center gap-2 text-[12px]">
                  <span className="font-semibold tracking-wide uppercase text-mint-400">{formatShortDay(activeSnapshot.snapshotDate)}</span>
                  <span className="text-white/50">·</span>
                  <span className="font-display text-[14px] font-semibold tabular-nums">{activeSnapshot.readinessScore.toFixed(1)} / 100</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums text-white/85">
                  <span>Interview: {activeSnapshot.interviewComponent?.toFixed(1) ?? "–"}</span>
                  <span>Prep: {activeSnapshot.prepComponent?.toFixed(1) ?? "–"}</span>
                  <span>Habit: {activeSnapshot.habitComponent?.toFixed(1) ?? "–"}</span>
                </div>
              </div>
            )}

            <div className="relative flex h-44 gap-3 pt-2">
              <div className="flex flex-col justify-between pb-6 text-right text-[11px] tabular-nums text-text-muted" aria-hidden="true">
                <span>100</span>
                <span>50</span>
                <span>0</span>
              </div>

              <div className="relative flex flex-1 flex-col">
                <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between" aria-hidden="true">
                  <div className="border-b border-dashed border-border" />
                  <div className="border-b border-dashed border-border" />
                  <div className="border-b border-border" />
                </div>

                <div className="relative z-10 flex flex-1 items-end gap-1.5 overflow-x-auto pb-6">
                  {history.map((row) => {
                    const isActive = activeSnapshot?.snapshotDate === row.snapshotDate;
                    const singleVal = valueForSeries(row, focus);
                    const contrib = computeWeightedContributions(row);

                    return (
                      <button
                        key={row.snapshotDate}
                        type="button"
                        onClick={() => setActiveDate(row.snapshotDate)}
                        onMouseEnter={() => setActiveDate(row.snapshotDate)}
                        onFocus={() => setActiveDate(row.snapshotDate)}
                        aria-label={`${row.snapshotDate}: ${seriesInfo.label} ${singleVal?.toFixed(1) ?? "no data"}`}
                        className="group relative flex h-full min-w-[14px] max-w-10 flex-1 flex-col items-center justify-end rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
                      >
                        {focus === "readiness" ? (
                          <div
                            className={`flex w-full flex-col justify-end overflow-hidden rounded-t transition-opacity ${
                              isActive ? "ring-2 ring-ink-950 ring-offset-1" : "opacity-90 group-hover:opacity-100"
                            }`}
                            style={{ height: `${Math.max(4, Math.min(100, row.readinessScore))}%` }}
                          >
                            {contrib.habit > 0 && (
                              <div className="w-full bg-status-info" style={{ flexGrow: contrib.habit }} title={`Habit share ${contrib.habit}`} />
                            )}
                            {contrib.prep > 0 && (
                              <div className="w-full bg-mint-500" style={{ flexGrow: contrib.prep }} title={`Prep share ${contrib.prep}`} />
                            )}
                            {contrib.interview > 0 && (
                              <div className="w-full bg-ink-950" style={{ flexGrow: contrib.interview }} title={`Interview share ${contrib.interview}`} />
                            )}
                          </div>
                        ) : (
                          <div
                            className={`w-full rounded-t transition-opacity ${
                              singleVal === null ? "bg-border" : seriesInfo.colorClass
                            } ${isActive ? "ring-2 ring-ink-950 ring-offset-1" : "opacity-90 group-hover:opacity-100"}`}
                            style={{ height: `${singleVal === null ? 3 : Math.max(4, Math.min(100, singleVal))}%` }}
                          />
                        )}

                        <span className="absolute -bottom-5 truncate text-[10px] tabular-nums text-text-muted">
                          {history.length <= 12 ? formatShortDay(row.snapshotDate) : row.snapshotDate.slice(8)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {focus === "readiness" && (
              <div className="flex flex-wrap items-center gap-4 border-t border-border pt-3 text-[11px] text-text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-xs bg-ink-950" aria-hidden="true" />
                  Mock interviews (45%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-xs bg-mint-500" aria-hidden="true" />
                  Prep drills (30%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-xs bg-status-info" aria-hidden="true" />
                  Career habits (25%)
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      <section
        aria-labelledby="readiness-breakdown-title"
        className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5 lg:col-span-4"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 id="readiness-breakdown-title" className="font-display text-[15px] font-semibold text-ink-950">
              Readiness breakdown
            </h2>
            {current && <span className="font-display text-[15px] font-semibold tabular-nums text-ink-950">{current.readinessScore.toFixed(1)}</span>}
          </div>

          {isPending ? (
            <div role="status" aria-label="Loading breakdown" className="mt-4 h-44 animate-pulse rounded-md bg-surface-muted" />
          ) : !current ? (
            <p className="mt-4 text-[13px] text-text-muted">No active signal weights yet.</p>
          ) : (
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <GoalGauge score={current.readinessScore} />
                {confidence && (
                  <div className="flex flex-col gap-1.5">
                    <span className={`inline-flex w-fit items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${confidence.badgeClass}`}>
                      {confidence.label}
                    </span>
                    <p className="text-[12px] text-text-muted">{confidence.detail}</p>
                    <p className="text-[11px] text-text-muted">Snapshot {formatShortDay(current.snapshotDate)}</p>
                  </div>
                )}
              </div>

              <ul className="flex flex-col gap-3 border-t border-border pt-3">
                {[
                  { label: "Mock interviews", weight: "45% base", score: current.interviewComponent, dot: "bg-ink-950", bar: "bg-ink-950" },
                  { label: "Prep drills", weight: "30% base", score: current.prepComponent, dot: "bg-mint-500", bar: "bg-mint-500" },
                  { label: "Career habits", weight: "25% base", score: current.habitComponent, dot: "bg-status-info", bar: "bg-status-info" },
                ].map((pillar) => {
                  const pct = pillar.score === null ? 0 : Math.max(0, Math.min(100, pillar.score));
                  return (
                    <li key={pillar.label} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="flex items-center gap-2 font-medium text-ink-950">
                          <span className={`h-2 w-2 rounded-xs ${pillar.dot}`} aria-hidden="true" />
                          {pillar.label}
                          <span className="text-[11px] font-normal text-text-muted">({pillar.weight})</span>
                        </span>
                        <span className="font-semibold tabular-nums text-ink-950">{pillar.score === null ? "–" : pillar.score.toFixed(1)}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div className={`h-full rounded-full ${pillar.bar}`} style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
