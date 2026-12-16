"use client";

import Link from "next/link";
import { AiUsageCard } from "@/features/analytics/ai-usage-card";
import { ReadinessCard } from "@/features/analytics/readiness-card";
import { WeakSpotsCard } from "@/features/analytics/weak-spots-card";
import { FunnelCard } from "@/features/applications/funnel-card";

export default function DashboardPage() {
  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">Dashboard</h1>
          <p className="text-[13px] text-text-muted">Career readiness, skill weak spots, application funnel, and AI usage.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[13px]">
          <Link href="/prep" className="rounded-md border border-border bg-surface px-3 py-1.5 font-medium text-ink-950 hover:bg-surface-muted">
            New prep drill
          </Link>
          <Link href="/habits" className="rounded-md bg-mint-500 px-3 py-1.5 font-semibold text-ink-950 hover:bg-mint-400">
            Log habits
          </Link>
        </div>
      </div>

      <ReadinessCard />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <WeakSpotsCard />
        <AiUsageCard />
      </div>

      <FunnelCard />
    </div>
  );
}
