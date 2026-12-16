"use client";

import type { Funnel } from "@axentra/contracts";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { STATUS_LABEL } from "./labels";

const pct = (r: number | null) => (r === null ? "–" : `${Math.round(r * 100)}%`);

const STEPS: { key: keyof Funnel["conversion"]; label: string; bar: string }[] = [
  { key: "appliedToScreening", label: "Applied → Screening", bar: "bg-ink-950" },
  { key: "screeningToTechnical", label: "Screening → Technical", bar: "bg-mint-500" },
  { key: "technicalToOffer", label: "Technical → Offer", bar: "bg-status-info" },
];

export function FunnelCard() {
  const funnel = useQuery({ queryKey: ["applications", "funnel"], queryFn: () => api<Funnel>("/applications/funnel") });

  return (
    <section aria-labelledby="funnel-title" className="rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="h-4 w-1 rounded-full bg-mint-500" aria-hidden="true" />
          <div>
            <h2 id="funnel-title" className="font-display text-[15px] font-semibold text-ink-950">
              Application funnel
            </h2>
            <p className="text-[12px] text-text-muted">Stage-by-stage progression & median dwell time</p>
          </div>
        </div>
        <Link href="/applications/board" className="text-[12px] font-medium text-mint-700 underline-offset-2 hover:underline">
          Open Kanban board
        </Link>
      </div>

      {funnel.isPending ? (
        <div role="status" aria-label="Loading funnel" className="mt-4 h-24 animate-pulse rounded-md bg-surface-muted" />
      ) : funnel.isError ? (
        <div role="alert" className="mt-3 flex items-center gap-3 text-[13px] text-status-danger">
          Could not load the funnel: {funnel.error.message}
          <Button variant="secondary" size="sm" onClick={() => funnel.refetch()}>
            Retry
          </Button>
        </div>
      ) : funnel.data.total === 0 ? (
        <p className="mt-3 text-[13px] text-text-muted">
          Conversion rates appear once you track applications.{" "}
          <Link href="/applications" className="font-medium text-mint-700 underline-offset-2 hover:underline">
            Add one
          </Link>
        </p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ key, label, bar }) => {
              const rate = funnel.data.conversion[key];
              const width = rate === null ? 0 : Math.max(4, Math.min(100, Math.round(rate * 100)));
              return (
                <div key={key} className="rounded-md border border-border bg-surface-muted/35 p-3">
                  <dt className="text-[12px] text-text-muted">{label}</dt>
                  <dd className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink-950">{pct(rate)}</dd>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border">
                    <div className={`h-full rounded-full ${bar}`} style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
            <div className="rounded-md border border-border bg-surface-muted/35 p-3">
              <dt className="text-[12px] text-text-muted">Ghosted (21+ days silent)</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink-950">{funnel.data.ghosted}</dd>
              <p className="mt-2 text-[11px] tabular-nums text-text-muted">{funnel.data.total} total tracked</p>
            </div>
          </dl>
          {Object.keys(funnel.data.medianDaysInStage).length > 0 && (
            <p className="mt-4 text-[12px] text-text-muted">
              Median days in stage:{" "}
              {Object.entries(funnel.data.medianDaysInStage)
                .map(([s, d]) => `${STATUS_LABEL[s as keyof typeof STATUS_LABEL]} ${d}d`)
                .join(" · ")}
            </p>
          )}
        </>
      )}
    </section>
  );
}
