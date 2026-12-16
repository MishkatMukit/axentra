"use client";

import type { AiUsageResponse } from "@axentra/contracts";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatModuleName, formatShortDay, formatUsd } from "./format";

const intFmt = new Intl.NumberFormat();
const MODULE_COLORS = ["bg-ink-950", "bg-mint-500", "bg-status-info", "bg-status-warning"];

export function AiUsageCard({
  days,
  usage,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: {
  days: number;
  usage?: AiUsageResponse;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}) {
  const [showDaily, setShowDaily] = useState(false);

  return (
    <section aria-labelledby="ai-usage-title" className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-4 w-1 rounded-full bg-mint-500" aria-hidden="true" />
            <div>
              <h2 id="ai-usage-title" className="font-display text-[15px] font-semibold text-ink-950">
                AI spend by module
              </h2>
              <p className="text-[12px] text-text-muted">Estimated USD & token usage over {days} days</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {usage && (
              <span className="font-display text-[15px] font-semibold tabular-nums text-ink-950">{formatUsd(usage.totalCostUsd)}</span>
            )}
            {(usage?.byDate.length ?? 0) > 0 && (
              <button
                type="button"
                aria-pressed={showDaily}
                onClick={() => setShowDaily((v) => !v)}
                className="h-7 rounded-md border border-border bg-surface px-2.5 text-[11px] font-medium text-text-muted hover:bg-surface-muted hover:text-ink-950"
              >
                {showDaily ? "By module" : "By date"}
              </button>
            )}
          </div>
        </div>

        {isPending ? (
          <div role="status" aria-label="Loading AI usage" className="mt-4 h-44 animate-pulse rounded-md bg-surface-muted" />
        ) : isError ? (
          <div role="alert" className="mt-4 flex items-center gap-3 text-[13px] text-status-danger">
            Could not load AI spend: {errorMessage}
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Retry
            </Button>
          </div>
        ) : !usage ? null : (
          <>
            <dl className="mt-4 grid grid-cols-3 gap-4 border-b border-border pb-3.5">
              <div>
                <dt className="text-[11px] text-text-muted">Est. spend</dt>
                <dd className="font-display text-xl font-semibold tabular-nums text-ink-950">{formatUsd(usage.totalCostUsd)}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-text-muted">LLM calls</dt>
                <dd className="font-display text-xl font-semibold tabular-nums">{intFmt.format(usage.totalCalls)}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-text-muted">Total tokens</dt>
                <dd className="font-display text-xl font-semibold tabular-nums">
                  {intFmt.format(usage.totalInputTokens + usage.totalOutputTokens)}
                </dd>
              </div>
            </dl>

            {usage.totalCalls === 0 ? (
              <p className="mt-4 text-[13px] text-text-muted">No AI executions recorded in the last {days} days.</p>
            ) : showDaily ? (
              <div className="mt-4 max-h-52 overflow-y-auto rounded-md border border-border">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-surface-muted text-text-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Calls</th>
                      <th className="px-3 py-2 font-medium">Tokens</th>
                      <th className="px-3 py-2 text-right font-medium">Est. USD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {[...usage.byDate].reverse().map((row) => (
                      <tr key={row.date}>
                        <td className="px-3 py-1.5">{formatShortDay(row.date)}</td>
                        <td className="px-3 py-1.5">{row.calls}</td>
                        <td className="px-3 py-1.5">{intFmt.format(row.inputTokens + row.outputTokens)}</td>
                        <td className="px-3 py-1.5 text-right font-semibold text-ink-950">{formatUsd(row.estimatedCostUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="mt-4 flex flex-col gap-3">
                {usage.byModule.map((mod, idx) => {
                  const share =
                    usage.totalCostUsd > 0
                      ? Math.round((mod.estimatedCostUsd / usage.totalCostUsd) * 100)
                      : Math.round((mod.calls / Math.max(1, usage.totalCalls)) * 100);
                  const dotColor = MODULE_COLORS[idx % MODULE_COLORS.length]!;
                  return (
                    <li key={mod.module} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-3 text-[13px]">
                        <span className="flex items-center gap-2 font-medium text-ink-950">
                          <span className={`h-2 w-2 rounded-xs ${dotColor}`} aria-hidden="true" />
                          {formatModuleName(mod.module)}
                        </span>
                        <span className="text-[12px] tabular-nums text-text-muted">
                          {mod.calls} {mod.calls === 1 ? "call" : "calls"} · {intFmt.format(mod.inputTokens + mod.outputTokens)} tok ·{" "}
                          <span className="font-semibold text-ink-950">{formatUsd(mod.estimatedCostUsd)}</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div className={`h-full rounded-full ${dotColor}`} style={{ width: `${Math.max(4, share)}%` }} />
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
