"use client";

import { Table, TrendingUp } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useReadiness } from "./api";
import { buildReadinessChartPoints, CONFIDENCE_META, formatShortDay } from "./format";

const GAUGE_RADIUS = 46;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;
const CHART_W = 560;
const CHART_H = 144;

const scoreText = (value: number | null) => (value === null ? "No recent data" : `${value.toFixed(1)} / 100`);

function GoalGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const offset = GAUGE_CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
      <svg viewBox="0 0 112 112" className="h-32 w-32 -rotate-90" aria-hidden="true">
        <circle cx="56" cy="56" r={GAUGE_RADIUS} fill="none" stroke="var(--color-border)" strokeWidth="10" />
        <motion.circle
          cx="56"
          cy="56"
          r={GAUGE_RADIUS}
          fill="none"
          stroke="var(--color-mint-500)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={GAUGE_CIRCUMFERENCE}
          initial={{ strokeDashoffset: GAUGE_CIRCUMFERENCE }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-3xl font-semibold tracking-tight tabular-nums text-ink-950">{Math.round(clamped)}</span>
        <span className="text-[11px] font-medium text-text-muted">of 100</span>
      </div>
    </div>
  );
}

export function ReadinessCard() {
  const [days, setDays] = useState<14 | 30>(30);
  const [showTable, setShowTable] = useState(false);
  const readiness = useReadiness(days);

  const current = readiness.data?.current ?? null;
  const history = readiness.data?.history ?? [];
  const points = buildReadinessChartPoints(history, CHART_W, CHART_H);
  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  const confidence = current ? CONFIDENCE_META[current.confidenceLevel] : null;

  return (
    <section aria-labelledby="readiness-title" className="rounded-lg border border-border bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="readiness-title" className="font-display text-lg font-semibold">
            Career readiness
          </h2>
          <p className="text-[13px] text-text-muted">Trailing 14-day blend of mock interviews (45%), prep drills (30%), and career habits (25%).</p>
        </div>

        <div className="flex items-center gap-2">
          <div role="group" aria-label="Readiness history window" className="inline-flex rounded-md border border-border bg-surface-muted p-0.5">
            {([14, 30] as const).map((windowDays) => {
              const active = days === windowDays;
              return (
                <button
                  key={windowDays}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDays(windowDays)}
                  className={`rounded px-2.5 py-1 text-[12px] font-medium transition-colors ${
                    active ? "bg-surface text-ink-950 shadow-xs" : "text-text-muted hover:text-text"
                  }`}
                >
                  {windowDays}d
                </button>
              );
            })}
          </div>

          {history.length > 0 && (
            <button
              type="button"
              aria-pressed={showTable}
              onClick={() => setShowTable((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-[12px] font-medium text-text-muted hover:text-text"
            >
              {showTable ? <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> : <Table className="h-3.5 w-3.5" aria-hidden="true" />}
              {showTable ? "Chart" : "Table"}
            </button>
          )}
        </div>
      </div>

      {readiness.isPending ? (
        <div role="status" aria-label="Loading career readiness" className="mt-5 h-44 animate-pulse rounded-md bg-surface-muted" />
      ) : readiness.isError ? (
        <div role="alert" className="mt-4 flex items-center gap-3 text-[13px] text-status-danger">
          Could not load readiness score: {readiness.error.message}
          <Button variant="secondary" size="sm" onClick={() => readiness.refetch()}>
            Retry
          </Button>
        </div>
      ) : !current ? (
        <div className="mt-5 rounded-md border border-dashed border-border bg-surface-muted/40 p-5">
          <p className="text-[13px] text-text-muted">
            Your readiness score starts after your first graded{" "}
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
            . Cold-start scoring automatically re-normalizes across active signals.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="flex items-center gap-5 lg:col-span-5">
            <GoalGauge score={current.readinessScore} />
            <div className="flex flex-col gap-2">
              {confidence && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[12px] font-medium ${confidence.badgeClass}`}>
                    {confidence.label}
                  </span>
                  <span className="text-[12px] text-text-muted">{confidence.detail}</span>
                </div>
              )}

              <dl className="grid grid-cols-1 gap-1.5 text-[13px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-text-muted">Interviews (45%)</dt>
                  <dd className="font-medium tabular-nums">{scoreText(current.interviewComponent)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-text-muted">Prep drills (30%)</dt>
                  <dd className="font-medium tabular-nums">{scoreText(current.prepComponent)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-text-muted">Career habits (25%)</dt>
                  <dd className="font-medium tabular-nums">{scoreText(current.habitComponent)}</dd>
                </div>
              </dl>

              <p className="text-[12px] text-text-muted">Updated {formatShortDay(current.snapshotDate)}</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            {history.length === 0 ? (
              <p className="text-[13px] text-text-muted">No daily snapshots within the last {days} days.</p>
            ) : showTable ? (
              <div className="max-h-48 overflow-y-auto rounded-md border border-border">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-surface-muted text-text-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Score</th>
                      <th className="px-3 py-2 font-medium">Interview</th>
                      <th className="px-3 py-2 font-medium">Prep</th>
                      <th className="px-3 py-2 font-medium">Habit</th>
                      <th className="px-3 py-2 font-medium">Confidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {[...history].reverse().map((row) => (
                      <tr key={row.snapshotDate}>
                        <td className="px-3 py-1.5">{row.snapshotDate}</td>
                        <td className="px-3 py-1.5 font-semibold text-ink-950">{row.readinessScore.toFixed(1)}</td>
                        <td className="px-3 py-1.5">{row.interviewComponent === null ? "–" : row.interviewComponent.toFixed(1)}</td>
                        <td className="px-3 py-1.5">{row.prepComponent === null ? "–" : row.prepComponent.toFixed(1)}</td>
                        <td className="px-3 py-1.5">{row.habitComponent === null ? "–" : row.habitComponent.toFixed(1)}</td>
                        <td className="px-3 py-1.5">{row.confidenceLevel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-[12px] text-text-muted">
                  <span>{days}-day trend</span>
                  <span className="tabular-nums">
                    {formatShortDay(history[0]!.snapshotDate)} – {formatShortDay(history.at(-1)!.snapshotDate)}
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                  role="img"
                  aria-label={`Readiness trend over ${history.length} snapshots, latest ${current.readinessScore.toFixed(1)} of 100`}
                  className="h-36 w-full rounded-md border border-border bg-surface-muted/30"
                >
                  {[0, 50, 100].map((level) => {
                    const y = Math.round((16 + (1 - level / 100) * (CHART_H - 32)) * 10) / 10;
                    return (
                      <line key={level} x1={16} y1={y} x2={CHART_W - 16} y2={y} stroke="var(--color-border)" strokeDasharray="3 3" strokeWidth="1" />
                    );
                  })}
                  {points.length > 1 && (
                    <polyline fill="none" stroke="var(--color-mint-500)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={polyline} />
                  )}
                  {points.map((pt, idx) => {
                    const isLatest = idx === points.length - 1;
                    return (
                      <circle
                        key={pt.date}
                        cx={pt.x}
                        cy={pt.y}
                        r={isLatest ? 4.5 : 3}
                        fill={isLatest ? "var(--color-ink-950)" : "var(--color-mint-500)"}
                        stroke="var(--color-surface)"
                        strokeWidth="1.5"
                      >
                        <title>{`${pt.date}: ${pt.score.toFixed(1)}`}</title>
                      </circle>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
