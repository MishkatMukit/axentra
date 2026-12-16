"use client";

import { FunnelCard } from "@/features/applications/funnel-card";

export default function DashboardPage() {
  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold">Dashboard</h1>
      <FunnelCard />
    </div>
  );
}
