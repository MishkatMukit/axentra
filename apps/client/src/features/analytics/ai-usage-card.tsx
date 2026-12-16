"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAiUsage } from "./api";
import { formatModuleName, formatShortDay, formatUsd } from "./format";

const intFmt = new Intl.NumberFormat();

export function AiUsageCard() {
  const [days, setDays] = useState<7 | 30>(30);
  const [showDaily, setShowDaily] = useState(false);
  const usage = useAiUsage(days);

  return (
    <section aria-labelledby="ai-usage-title" className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="ai-usage-title" className="font-display text-lg font-semibold">
              AI spend
            </h2>
            <p className="text-[13px] text-text-muted">Token usage and estimated USD cost grouped by feature module.</p>
          </div>

          <div className="flex items-center gap-2">
            <div role="group" aria-label="AI usage window" className="inline-flex rounded-md border border-border bg-surface-muted p-0.5">
              {([7, 30] as const).map((windowDays) => {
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
            {(usage.data?.byDate.length ?? 0) > 0 && (
              <button
                type="button"
                aria-pressed={showDaily}
                onClick={() => setShowDaily((v) => !v)}
                className="rounded-md border border-border bg-surface px-2.5 py-1 text-[12px] font-medium text-text-muted hover:text-text"
              >
                {showDaily ? "By module" : "By date"}
              </button>
            )}
          </div>
        </div>

        {usage.isPending ? (
          <div role="status" aria-label="Loading AI usage" className="mt-4 h-40 animate-pulse rounded-md bg-surface-muted" />
        ) : usage.isError ? (
          <div role="alert" className="mt-4 flex items-center gap-3 text-[13px] text-status-danger">
            Could not load AI spend: {usage.error.message}
            <Button variant="secondary" size="sm" onClick={() => usage.refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            <dl className="mt-4 grid grid-cols-3 gap-4 border-b border-border pb-4">
              <div>
                <dt className="text-[12px] text-text-muted">Est. spend ({days}d)</dt>
                <dd className="font-display text-2xl font-semibold tabular-nums text-ink-950">{formatUsd(usage.data.totalCostUsd)}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-text-muted">LLM calls</dt>
                <dd className="font-display text-2xl font-semibold tabular-nums">{intFmt.format(usage.data.totalCalls)}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-text-muted">Tokens (in + out)</dt>
                <dd className="font-display text-2xl font-semibold tabular-nums">
                  {intFmt.format(usage.data.totalInputTokens + usage.data.totalOutputTokens)}
                </dd>
              </div>
            </dl>

            {usage.data.totalCalls === 0 ? (
              <p className="mt-4 text-[13px] text-text-muted">No AI executions recorded in the last {days} days.</p>
            ) : showDaily ? (
              <div className="mt-4 max-h-52 overflow-y-auto rounded-md border border-border">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-surface-muted text-text-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Calls</th>
                      <th className="px-3 py-2 font-medium">Tokens</th>
                      <th className="px-3 py-2 font-medium text-right">Est. USD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {[...usage.data.byDate].reverse().map((row) => (
                      <tr key={row.date}>
                        <td className="px-3 py-1.5">{formatShortDay(row.date)}</td>
                        <td className="px-3 py-1.5">{row.calls}</td>
                        <td className="px-3 py-1.5">{intFmt.format(row.inputTokens + row.outputTokens)}</td>
                        <td className="px-3 py-1.5 text-right font-medium text-ink-950">{formatUsd(row.estimatedCostUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="mt-4 flex flex-col gap-3">
                {usage.data.byModule.map((mod) => {
                  const share =
                    usage.data.totalCostUsd > 0
                      ? Math.round((mod.estimatedCostUsd / usage.data.totalCostUsd) * 100)
                      : Math.round((mod.calls / Math.max(1, usage.data.totalCalls)) * 100);
                  return (
                    <li key={mod.module} className="flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-3 text-[13px]">
                        <span className="font-medium text-ink-950">{formatModuleName(mod.module)}</span>
                        <span className="text-[12px] tabular-nums text-text-muted">
                          {mod.calls} {mod.calls === 1 ? "call" : "calls"} · {intFmt.format(mod.inputTokens + mod.outputTokens)} tok ·{" "}
                          <span className="font-semibold text-ink-950">{formatUsd(mod.estimatedCostUsd)}</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                        <div className="h-full rounded-full bg-ink-950" style={{ width: `${Math.max(4, share)}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
