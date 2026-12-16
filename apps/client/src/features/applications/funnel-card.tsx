"use client";

import type { Funnel } from "@axentra/contracts";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { STATUS_LABEL } from "./labels";

const pct = (r: number | null) => (r === null ? "–" : `${Math.round(r * 100)}%`);

const STEPS: { key: keyof Funnel["conversion"]; label: string }[] = [
  { key: "appliedToScreening", label: "Applied → Screening" },
  { key: "screeningToTechnical", label: "Screening → Technical" },
  { key: "technicalToOffer", label: "Technical → Offer" },
];

export function FunnelCard() {
  const funnel = useQuery({ queryKey: ["applications", "funnel"], queryFn: () => api<Funnel>("/applications/funnel") });

  return (
    <section aria-labelledby="funnel-title" className="rounded-lg border border-border bg-surface p-5">
      <h2 id="funnel-title" className="font-display text-lg font-semibold">
        Application funnel
      </h2>
      {funnel.isPending ? (
        <div role="status" aria-label="Loading funnel" className="mt-4 h-24 animate-pulse rounded-md bg-surface-muted" />
      ) : funnel.isError ? (
        <div role="alert" className="mt-3 flex items-center gap-3 text-[13px]">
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
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {STEPS.map(({ key, label }) => (
              <div key={key}>
                <dt className="text-[12px] text-text-muted">{label}</dt>
                <dd className="font-display text-2xl font-semibold tabular-nums">{pct(funnel.data.conversion[key])}</dd>
              </div>
            ))}
            <div>
              <dt className="text-[12px] text-text-muted">Ghosted (21+ days silent)</dt>
              <dd className="font-display text-2xl font-semibold tabular-nums">{funnel.data.ghosted}</dd>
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
