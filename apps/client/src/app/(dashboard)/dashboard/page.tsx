"use client";

import type { Funnel } from "@axentra/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, RefreshCw } from "lucide-react";
import { useState } from "react";
import { AiUsageCard } from "@/features/analytics/ai-usage-card";
import { analyticsKeys, useAiUsage, useReadiness, useSkillMasteries } from "@/features/analytics/api";
import { buildAnalyticsCsv, formatShortDay } from "@/features/analytics/format";
import { KpiStrip, type ReadinessSeriesKey } from "@/features/analytics/kpi-strip";
import { ReadinessCard } from "@/features/analytics/readiness-card";
import { WeakSpotsCard } from "@/features/analytics/weak-spots-card";
import { useApplications } from "@/features/applications/api";
import { FunnelCard } from "@/features/applications/funnel-card";
import { useToday } from "@/features/habits/api";
import { api } from "@/lib/api";

const WINDOW_OPTIONS = [
  { days: 7, label: "Last 7 days" },
  { days: 14, label: "Last 14 days" },
  { days: 30, label: "Last 30 days" },
  { days: 60, label: "Last 60 days" },
  { days: 90, label: "Last 90 days" },
] as const;

const VIEW_TABS = [
  { id: "overview", label: "Overview" },
  { id: "readiness", label: "Readiness" },
  { id: "skills", label: "Skills & Prep" },
  { id: "funnel", label: "Pipeline Funnel" },
  { id: "ai-usage", label: "AI Spend" },
] as const;

type ViewTab = (typeof VIEW_TABS)[number]["id"];

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const [days, setDays] = useState<number>(30);
  const [focus, setFocus] = useState<ReadinessSeriesKey>("readiness");
  const [tab, setTab] = useState<ViewTab>("overview");

  const readiness = useReadiness(days);
  const skills = useSkillMasteries();
  const aiUsage = useAiUsage(days);
  const funnel = useQuery({ queryKey: ["applications", "funnel"], queryFn: () => api<Funnel>("/applications/funnel") });
  const applications = useApplications({ page: 1, limit: 1 });
  const todayHabits = useToday();

  const refreshing = readiness.isFetching || skills.isFetching || aiUsage.isFetching || funnel.isFetching;

  const handleRefresh = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: analyticsKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["applications", "funnel"] }),
      queryClient.invalidateQueries({ queryKey: ["habits", "today"] }),
    ]);
  };

  const handleExportCsv = () => {
    const csv = buildAnalyticsCsv({
      days,
      readiness: readiness.data,
      skills: skills.data,
      aiUsage: aiUsage.data,
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `axentra-analytics-${days}d.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const history = readiness.data?.history ?? [];
  const rangeSummary =
    history.length > 0
      ? `${formatShortDay(history[0]!.snapshotDate)} – ${formatShortDay(history.at(-1)!.snapshotDate)} · ${history.length} readiness ${
          history.length === 1 ? "snapshot" : "snapshots"
        }`
      : `Trailing ${days}-day window · Event-driven + nightly snapshots`;

  return (
    <div className="flex max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
            <span className="h-2 w-2 rounded-full bg-mint-500" aria-hidden="true" />
            Career telemetry · Live snapshots
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-ink-950">Analytics & Readiness</h1>
          <p className="mt-0.5 text-[13px] text-text-muted">{rangeSummary}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-[13px] font-medium text-ink-950 transition-colors hover:bg-surface-muted disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-ink-950 px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-2">
        <div role="group" aria-label="Timeframe window" className="flex flex-wrap items-center gap-1">
          {WINDOW_OPTIONS.map((opt) => {
            const active = days === opt.days;
            return (
              <button
                key={opt.days}
                type="button"
                aria-pressed={active}
                onClick={() => setDays(opt.days)}
                className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  active ? "bg-surface-muted font-semibold text-ink-950 ring-1 ring-border" : "text-text-muted hover:text-ink-950"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span className="px-2 text-[11px] tabular-nums text-text-muted">
          {aiUsage.data ? `${aiUsage.data.totalCalls} AI calls` : "Loading telemetry…"} · {skills.data?.length ?? 0} skill tags
        </span>
      </div>

      <div role="tablist" aria-label="Dashboard sections" className="flex gap-5 overflow-x-auto border-b border-border">
        {VIEW_TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`shrink-0 border-b-2 pb-2.5 text-[13px] font-medium transition-colors ${
                active ? "border-ink-950 text-ink-950" : "border-transparent text-text-muted hover:text-ink-950"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "overview" && (
        <>
          <KpiStrip
            days={days}
            focus={focus}
            onSelectFocus={setFocus}
            readiness={readiness.data}
            skills={skills.data}
            aiUsage={aiUsage.data}
            funnel={funnel.data}
            appsTotal={applications.data?.meta.total}
            todayHabits={todayHabits.data}
            isPending={readiness.isPending}
          />

          <ReadinessCard
            days={days}
            focus={focus}
            readiness={readiness.data}
            isPending={readiness.isPending}
            isError={readiness.isError}
            errorMessage={readiness.error?.message}
            onRetry={() => readiness.refetch()}
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <WeakSpotsCard />
            <AiUsageCard
              days={days}
              usage={aiUsage.data}
              isPending={aiUsage.isPending}
              isError={aiUsage.isError}
              errorMessage={aiUsage.error?.message}
              onRetry={() => aiUsage.refetch()}
            />
          </div>

          <FunnelCard />
        </>
      )}

      {tab === "readiness" && (
        <ReadinessCard
          days={days}
          focus={focus}
          readiness={readiness.data}
          isPending={readiness.isPending}
          isError={readiness.isError}
          errorMessage={readiness.error?.message}
          onRetry={() => readiness.refetch()}
        />
      )}

      {tab === "skills" && <WeakSpotsCard />}

      {tab === "funnel" && <FunnelCard />}

      {tab === "ai-usage" && (
        <AiUsageCard
          days={days}
          usage={aiUsage.data}
          isPending={aiUsage.isPending}
          isError={aiUsage.isError}
          errorMessage={aiUsage.error?.message}
          onRetry={() => aiUsage.refetch()}
        />
      )}
    </div>
  );
}
