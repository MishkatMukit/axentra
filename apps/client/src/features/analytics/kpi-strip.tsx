"use client";

import type { AiUsageResponse, Funnel, ReadinessResponse, SkillMastery, Today } from "@axentra/contracts";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { buildSparklinePaths, computeSeriesDelta, formatUsd } from "./format";

export type ReadinessSeriesKey = "readiness" | "interview" | "prep" | "habit";

type KpiSparklineProps = {
  id: string;
  values: (number | null)[];
  stroke: string;
  fill: string;
};

function MiniSparkline({ id, values, stroke, fill }: KpiSparklineProps) {
  const paths = buildSparklinePaths(values, 88, 34, 3);
  if (!paths) {
    return (
      <div className="flex h-[34px] w-[88px] items-end justify-end">
        <span className="h-px w-14 bg-border" />
      </div>
    );
  }

  const gradId = `spark-${id}`;
  return (
    <svg viewBox="0 0 88 34" className="h-[34px] w-[88px] shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fill} stopOpacity="0.22" />
          <stop offset="100%" stopColor={fill} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={paths.areaPath} fill={`url(#${gradId})`} />
      <path d={paths.linePath} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DeltaPill({ delta, suffix = "" }: { delta: number | null; suffix?: string }) {
  if (delta === null) {
    return <span className="inline-flex items-center rounded bg-surface-muted px-1.5 py-0.5 text-[11px] font-medium text-text-muted">First baseline</span>;
  }
  if (delta >= 0) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded bg-mint-500/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-mint-700">
        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />+{delta.toFixed(1)}
        {suffix}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 rounded bg-status-danger/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-status-danger">
      <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
      {delta.toFixed(1)}
      {suffix}
    </span>
  );
}

export function KpiStrip({
  days,
  focus,
  onSelectFocus,
  readiness,
  skills,
  aiUsage,
  funnel,
  appsTotal,
  todayHabits,
  isPending,
}: {
  days: number;
  focus: ReadinessSeriesKey;
  onSelectFocus: (next: ReadinessSeriesKey) => void;
  readiness?: ReadinessResponse;
  skills?: SkillMastery[];
  aiUsage?: AiUsageResponse;
  funnel?: Funnel;
  appsTotal?: number;
  todayHabits?: Today;
  isPending: boolean;
}) {
  if (isPending) {
    return (
      <div role="status" aria-label="Loading dashboard metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-lg border border-border bg-surface p-4" />
        ))}
      </div>
    );
  }

  const current = readiness?.current ?? null;
  const history = readiness?.history ?? [];

  const primaryCards: {
    key: ReadinessSeriesKey;
    label: string;
    value: string;
    values: (number | null)[];
    accentClass: string;
    stroke: string;
    subtext: string;
    delta: { delta: number; previous: number } | null;
  }[] = [
    {
      key: "readiness",
      label: "Career readiness",
      value: current ? current.readinessScore.toFixed(1) : "–",
      values: history.map((h) => h.readinessScore),
      accentClass: "border-t-mint-500",
      stroke: "#00BD9B",
      subtext: current ? `${current.confidenceLevel.toLowerCase()} confidence` : "no active signal",
      delta: computeSeriesDelta(history.map((h) => h.readinessScore)),
    },
    {
      key: "interview",
      label: "Mock interviews",
      value: current?.interviewComponent !== null && current ? current.interviewComponent.toFixed(1) : "–",
      values: history.map((h) => h.interviewComponent),
      accentClass: "border-t-status-info",
      stroke: "#3538CD",
      subtext: "45% weight",
      delta: computeSeriesDelta(history.map((h) => h.interviewComponent)),
    },
    {
      key: "prep",
      label: "Prep drills",
      value: current?.prepComponent !== null && current ? current.prepComponent.toFixed(1) : "–",
      values: history.map((h) => h.prepComponent),
      accentClass: "border-t-mint-700",
      stroke: "#00806A",
      subtext: "30% weight",
      delta: computeSeriesDelta(history.map((h) => h.prepComponent)),
    },
    {
      key: "habit",
      label: "Career habits",
      value: current?.habitComponent !== null && current ? `${current.habitComponent.toFixed(0)}%` : "–",
      values: history.map((h) => h.habitComponent),
      accentClass: "border-t-status-warning",
      stroke: "#93370D",
      subtext: "25% weight",
      delta: computeSeriesDelta(history.map((h) => h.habitComponent)),
    },
  ];

  const scheduledCount = todayHabits?.habits.filter((h) => h.scheduledToday).length ?? 0;
  const completedToday = todayHabits?.habits.filter((h) => h.scheduledToday && h.rollup?.status === "COMPLETED").length ?? 0;
  const weakest = skills?.[0];
  const screenPct = funnel?.conversion.appliedToScreening !== null && funnel ? `${Math.round(funnel.conversion.appliedToScreening * 100)}%` : "–";
  const totalTokens = (aiUsage?.totalInputTokens ?? 0) + (aiUsage?.totalOutputTokens ?? 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {primaryCards.map((card) => {
          const selected = focus === card.key;
          return (
            <button
              key={card.key}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelectFocus(card.key)}
              className={`flex flex-col justify-between rounded-lg border-t-2 border bg-surface p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-ink-950 ${card.accentClass} ${
                selected ? "border-ink-950 ring-1 ring-ink-950 shadow-xs" : "border-border hover:border-ink-950/35"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[12px] font-medium text-text-muted">{card.label}</p>
                  <p className="mt-1 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink-950">{card.value}</p>
                </div>
                <MiniSparkline id={card.key} values={card.values} stroke={card.stroke} fill={card.stroke} />
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
                <DeltaPill delta={card.delta?.delta ?? null} />
                <span className="truncate text-text-muted">{card.subtext}</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex flex-col justify-between rounded-lg border border-t-2 border-border border-t-ink-950 bg-surface p-4">
          <p className="text-[12px] font-medium text-text-muted">Tracked applications</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink-950">{appsTotal ?? funnel?.total ?? 0}</p>
          <p className="mt-3 text-[11px] tabular-nums text-text-muted">
            {funnel?.ghosted ?? 0} ghosted (21+ days silent)
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-t-2 border-border border-t-status-info bg-surface p-4">
          <p className="text-[12px] font-medium text-text-muted">Applied → Screening</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink-950">{screenPct}</p>
          <p className="mt-3 text-[11px] tabular-nums text-text-muted">
            Today habits: {completedToday}/{scheduledCount} complete
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-t-2 border-border border-t-status-danger bg-surface p-4">
          <p className="text-[12px] font-medium text-text-muted">Lowest skill mastery</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink-950">
            {weakest ? weakest.ewmaScore.toFixed(1) : "–"}
          </p>
          <p className="mt-3 truncate text-[11px] text-text-muted">
            {weakest ? `${weakest.displayName} (${weakest.sampleCount} samples)` : "No skills scored yet"}
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-t-2 border-border border-t-mint-500 bg-surface p-4">
          <p className="text-[12px] font-medium text-text-muted">AI spend ({days}d)</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink-950">{formatUsd(aiUsage?.totalCostUsd ?? 0)}</p>
          <p className="mt-3 text-[11px] tabular-nums text-text-muted">
            {aiUsage?.totalCalls ?? 0} calls · {totalTokens.toLocaleString()} tokens
          </p>
        </div>
      </div>
    </div>
  );
}
