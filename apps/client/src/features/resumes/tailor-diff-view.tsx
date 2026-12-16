"use client";

import type { ApprovedBulletDecision, ApprovedSummaryDecision, ResumeTailorRun } from "@axentra/contracts";
import { Check, Pencil, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { useApplication } from "@/features/applications/api";
import { useApproveTailor, useDownloadPdf, useRequestTailor, useResumeVersion } from "@/features/resumes/api";

type Action = "ACCEPT" | "EDIT" | "REJECT";
type ItemState = { action: Action; editedText: string };

const DECISION_OPTIONS: { value: Action; label: string; icon: typeof Check }[] = [
  { value: "ACCEPT", label: "Accept", icon: Check },
  { value: "EDIT", label: "Edit", icon: Pencil },
  { value: "REJECT", label: "Reject", icon: X },
];

function DecisionBar({ value, onChange, label }: { value: Action; onChange: (a: Action) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-md border border-border bg-surface-muted p-0.5">
      {DECISION_OPTIONS.map(({ value: opt, label: optLabel, icon: Icon }) => {
        const active = value === opt;
        const activeTone =
          opt === "ACCEPT"
            ? "bg-mint-500 text-ink-950"
            : opt === "EDIT"
              ? "bg-ink-950 text-white"
              : "bg-surface text-status-danger border border-border";
        return (
          <button
            key={opt}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt)}
            className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink-950 ${
              active ? activeTone : "text-text-muted hover:text-text"
            }`}
          >
            <Icon aria-hidden className="size-3.5" />
            {optLabel}
          </button>
        );
      })}
    </div>
  );
}

function SideBySideCard({
  heading,
  subheading,
  originalText,
  proposedText,
  matchedJdKeywords,
  rationale,
  state,
  maxLength,
  disabled,
  onChange,
}: {
  heading: string;
  subheading?: string;
  originalText: string;
  proposedText: string;
  matchedJdKeywords: string[];
  rationale: string;
  state: ItemState;
  maxLength: number;
  disabled: boolean;
  onChange: (next: ItemState) => void;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-[15px] font-semibold text-text">{heading}</h3>
          {subheading && <p className="text-[13px] text-text-muted">{subheading}</p>}
        </div>
        {!disabled && (
          <DecisionBar
            label={`Decision for ${heading}`}
            value={state.action}
            onChange={(action) => onChange({ ...state, action })}
          />
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex flex-col gap-1 rounded-md border border-border bg-surface-muted p-3">
          <span className="text-[12px] font-medium text-text-muted">Original</span>
          <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-text">{originalText || "—"}</p>
        </div>

        <div
          className={`flex flex-col gap-1 rounded-md border p-3 ${
            state.action === "REJECT"
              ? "border-border bg-surface opacity-60"
              : "border-mint-700/30 bg-mint-500/5"
          }`}
        >
          <span className="text-[12px] font-medium text-text-muted">
            {state.action === "REJECT" ? "Rejected (kept original)" : state.action === "EDIT" ? "Your edit" : "Proposed"}
          </span>
          {state.action === "EDIT" && !disabled ? (
            <TextAreaField
              label={`Edit text for ${heading}`}
              rows={3}
              maxLength={maxLength}
              value={state.editedText}
              onChange={(e) => onChange({ ...state, editedText: e.target.value })}
              hint={`${state.editedText.length}/${maxLength} characters`}
            />
          ) : (
            <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-text">
              {state.action === "REJECT" ? originalText || "—" : state.action === "EDIT" ? state.editedText : proposedText}
            </p>
          )}
        </div>
      </div>

      {(rationale || matchedJdKeywords.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-[13px] text-text-muted">
          <p>{rationale}</p>
          {matchedJdKeywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {matchedJdKeywords.map((kw) => (
                <span key={kw} className="rounded-sm border border-border bg-surface-muted px-2 py-0.5 text-[12px] text-text">
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function TailorDiffView({ run, onRetried }: { run: ResumeTailorRun; onRetried: (newRunId: string) => void }) {
  const sourceVersion = useResumeVersion(run.sourceVersionId);
  const application = useApplication(run.jobApplicationId);
  const resultingVersion = useResumeVersion(run.resultingVersionId ?? undefined);
  const download = useDownloadPdf();
  const approve = useApproveTailor(run.id);
  const retryTailor = useRequestTailor();

  const diff = run.proposedDiff;
  const [title, setTitle] = useState("");
  const [summaryState, setSummaryState] = useState<ItemState>(() => ({
    action: "ACCEPT",
    editedText: diff?.summary?.proposedText ?? "",
  }));
  const [bulletStates, setBulletStates] = useState<Record<string, ItemState>>(() =>
    Object.fromEntries((diff?.bullets ?? []).map((b) => [b.bulletId, { action: "ACCEPT" as Action, editedText: b.proposedText }])),
  );
  const [approveKey, setApproveKey] = useState(() => crypto.randomUUID());

  const appLabel = application.data ? `${application.data.companyName} — ${application.data.position}` : "Target role";

  if (run.status === "PENDING") {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" aria-live="polite" className="rounded-lg border border-border bg-surface p-4">
          <p className="font-display text-[15px] font-semibold">Tailoring Master CV against {appLabel}…</p>
          <p className="mt-1 text-[13px] text-text-muted">Checking grounded keyword alignment and flagging missing skills.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="h-36 animate-pulse rounded-lg bg-border/60" />
          <div className="h-36 animate-pulse rounded-lg bg-border/60" />
        </div>
      </div>
    );
  }

  if (run.status === "FAILED") {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-status-danger/40 bg-surface p-6">
        <h2 className="font-display text-lg font-semibold">Tailoring failed</h2>
        <p className="text-[15px] text-text-muted">{run.errorMessage ?? "An unexpected error occurred while tailoring."}</p>
        <Button
          variant="secondary"
          disabled={retryTailor.isPending}
          onClick={() =>
            retryTailor.mutate(
              { versionId: run.sourceVersionId, jobApplicationId: run.jobApplicationId, key: crypto.randomUUID() },
              { onSuccess: (next) => onRetried(next.id) },
            )
          }
        >
          {retryTailor.isPending ? "Retrying…" : "Retry tailor analysis"}
        </Button>
        {retryTailor.isError && <p className="text-[13px] text-status-danger">{retryTailor.error.message}</p>}
      </div>
    );
  }

  const bullets = diff?.bullets ?? [];
  const summaryDiff = diff?.summary ?? null;
  const approvedAlready = Boolean(run.resultingVersionId);

  const countAction = (action: Action) =>
    bullets.filter((b) => (bulletStates[b.bulletId]?.action ?? "ACCEPT") === action).length +
    (summaryDiff && summaryState.action === action ? 1 : 0);

  const setAll = (action: Action) => {
    if (summaryDiff) setSummaryState((s) => ({ ...s, action }));
    setBulletStates((prev) => {
      const next: Record<string, ItemState> = {};
      for (const b of bullets) next[b.bulletId] = { action, editedText: prev[b.bulletId]?.editedText ?? b.proposedText };
      return next;
    });
  };

  const handleApprove = () => {
    const bulletDecisions: ApprovedBulletDecision[] = bullets.map((b) => {
      const st = bulletStates[b.bulletId] ?? { action: "ACCEPT" as Action, editedText: b.proposedText };
      return st.action === "EDIT" ? { bulletId: b.bulletId, action: "EDIT", editedText: st.editedText } : { bulletId: b.bulletId, action: st.action };
    });
    const summaryDecision: ApprovedSummaryDecision | undefined = summaryDiff
      ? summaryState.action === "EDIT"
        ? { action: "EDIT", editedText: summaryState.editedText }
        : { action: summaryState.action }
      : undefined;

    approve.mutate(
      {
        key: approveKey,
        title: title.trim() || undefined,
        summary: summaryDecision,
        bullets: bulletDecisions,
      },
      { onError: () => setApproveKey(crypto.randomUUID()) },
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface p-4">
        <div>
          <h2 className="font-display text-lg font-semibold">{appLabel}</h2>
          <p className="text-[13px] text-text-muted">
            {sourceVersion.data ? `Source v${sourceVersion.data.versionNumber}` : "Source resume"}
          </p>
        </div>
        {run.estimatedAtsBefore !== null && run.estimatedAtsAfter !== null && (
          <div className="flex items-center gap-3 rounded-md border border-border bg-surface-muted px-3 py-2 tabular-nums">
            <span className="text-[13px] text-text-muted">Estimated alignment</span>
            <span className="font-display text-[15px] font-semibold">
              {run.estimatedAtsBefore}% → <span className="text-mint-700">{run.estimatedAtsAfter}%</span>
            </span>
          </div>
        )}
      </div>

      {approvedAlready && resultingVersion.data && (
        <div role="status" aria-live="polite" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-mint-700/30 bg-mint-500/5 p-4">
          <div>
            <p className="font-display text-[15px] font-semibold">Tailored resume saved and linked to {appLabel}</p>
            <p className="text-[13px] text-text-muted">
              {resultingVersion.data.pdfReady ? "PDF ready for download." : "Building PDF in the background…"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={!resultingVersion.data.pdfReady || download.isPending}
              onClick={() => download.mutate(resultingVersion.data.id, { onSuccess: ({ url }) => window.location.assign(url) })}
            >
              {resultingVersion.data.pdfReady ? (download.isPending ? "Preparing…" : "Download tailored PDF") : "Building PDF…"}
            </Button>
            <Link
              href={`/resumes/${resultingVersion.data.documentId}`}
              className="rounded-md border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-text hover:bg-surface-muted"
            >
              Open document
            </Link>
          </div>
          {download.isError && <p className="w-full text-[13px] text-status-danger">{download.error.message}</p>}
        </div>
      )}

      <section className="rounded-lg border border-border bg-surface p-4">
        <h3 className="font-display text-[15px] font-semibold">Missing JD keywords</h3>
        {run.missingKeywords.length === 0 ? (
          <p className="mt-1 text-[13px] text-text-muted">No missing skills detected against your Master CV.</p>
        ) : (
          <>
            <p className="mt-1 text-[13px] text-text-muted">
              Absent from your Master CV and kept out of your resume so no unowned skills are fabricated.
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {run.missingKeywords.map((kw) => (
                <li key={kw} className="rounded-sm border border-status-warning/30 bg-status-warning/5 px-2.5 py-1 text-[13px] font-medium text-status-warning">
                  {kw}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {summaryDiff === null && bullets.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-6">
          <h3 className="font-display text-[15px] font-semibold">No bullet rewrites needed</h3>
          <p className="mt-1 text-[14px] text-text-muted">
            Your existing wording already matches the grounded JD signals. Approve to save a tailored snapshot linked to this application.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {!approvedAlready && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] text-text-muted">Review each suggested change before creating your tailored version.</p>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setAll("ACCEPT")}>
                  Accept all
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setAll("REJECT")}>
                  Reject all
                </Button>
              </div>
            </div>
          )}

          {summaryDiff && (
            <SideBySideCard
              heading="Professional summary"
              originalText={summaryDiff.originalText}
              proposedText={summaryDiff.proposedText}
              matchedJdKeywords={summaryDiff.matchedJdKeywords}
              rationale={summaryDiff.rationale}
              state={summaryState}
              maxLength={1500}
              disabled={approvedAlready}
              onChange={setSummaryState}
            />
          )}

          {bullets.map((b, i) => (
            <SideBySideCard
              key={b.bulletId}
              heading={b.parentLabel}
              subheading={`${b.section === "experience" ? "Experience" : "Project"} bullet ${i + 1}`}
              originalText={b.originalText}
              proposedText={b.proposedText}
              matchedJdKeywords={b.matchedJdKeywords}
              rationale={b.rationale}
              state={bulletStates[b.bulletId] ?? { action: "ACCEPT", editedText: b.proposedText }}
              maxLength={500}
              disabled={approvedAlready}
              onChange={(next) => setBulletStates((prev) => ({ ...prev, [b.bulletId]: next }))}
            />
          ))}
        </div>
      )}

      {!approvedAlready && (
        <div className="sticky bottom-0 flex flex-wrap items-end justify-between gap-4 rounded-lg border border-border bg-surface-muted/95 p-4">
          <div className="flex flex-1 flex-col gap-2 sm:max-w-sm">
            <TextField
              label="Tailored resume title (optional)"
              placeholder={`${appLabel} CV`}
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <p className="text-[13px] text-text-muted tabular-nums">
              {countAction("ACCEPT")} accepted · {countAction("EDIT")} edited · {countAction("REJECT")} rejected
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Button disabled={approve.isPending} onClick={handleApprove}>
              {approve.isPending ? "Creating tailored PDF…" : "Approve & build PDF"}
            </Button>
            {approve.isError && (
              <p role="alert" className="text-[13px] text-status-danger">
                {approve.error.message}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
