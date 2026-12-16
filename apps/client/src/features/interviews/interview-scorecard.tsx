"use client";

import type { InterviewDetail } from "@axentra/contracts";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudyBrief } from "@/features/prep/study-brief";
import { useReEvaluateInterview } from "./api";

const formatClock = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const barColor = (score: number) => {
  if (score >= 80) return "bg-mint-500";
  if (score >= 50) return "bg-status-warning";
  return "bg-status-danger";
};

const scoreText = (score: number) => {
  if (score >= 80) return "text-mint-700";
  if (score >= 50) return "text-status-warning";
  return "text-status-danger";
};

export function InterviewScorecard({ interview }: { interview: InterviewDetail }) {
  const reEvaluate = useReEvaluateInterview(interview.id);
  const evaluation = interview.evaluation;

  if (interview.state === "COMPLETED" || interview.state === "EVALUATING") {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" aria-live="polite" className="rounded-lg border border-border bg-surface p-5">
          <p className="font-display text-[16px] font-semibold">Evaluating interview transcript…</p>
          <p className="mt-1 text-[13px] text-text-muted">
            Scoring technical depth, problem solving, communication, JD relevance, and clarity across {interview.turns.length} turns.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-lg bg-border/60" />
          <div className="h-44 animate-pulse rounded-lg bg-border/60" />
        </div>
      </div>
    );
  }

  if (interview.state === "FAILED") {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-status-danger/40 bg-surface p-6">
        <h1 className="font-display text-lg font-semibold">Interview evaluation failed</h1>
        <p className="text-[15px] text-text-muted">{interview.errorMessage ?? "An unexpected error occurred while evaluating."}</p>
        <Button variant="secondary" disabled={reEvaluate.isPending} onClick={() => reEvaluate.mutate()}>
          <RotateCcw aria-hidden className="size-4" />
          {reEvaluate.isPending ? "Queueing…" : "Retry evaluation"}
        </Button>
        {reEvaluate.isError && <p className="text-[13px] text-status-danger">{reEvaluate.error.message}</p>}
      </div>
    );
  }

  const dimensions = evaluation
    ? [
        { label: "Technical accuracy", weight: "35%", score: evaluation.technicalScore },
        { label: "Problem solving", weight: "25%", score: evaluation.problemSolvingScore },
        { label: "Communication", weight: "15%", score: evaluation.communicationScore },
        { label: "JD relevance", weight: "15%", score: evaluation.jdRelevanceScore },
        { label: "Clarity", weight: "10%", score: evaluation.clarityScore },
      ]
    : [];

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface p-5">
        <div>
          <h1 className="font-display text-2xl font-semibold">{interview.persona}</h1>
          <p className="mt-0.5 text-[13px] text-text-muted tabular-nums">
            {interview.mode === "TOPIC_BASED" && interview.topic ? `${interview.topic} · ` : ""}
            {interview.difficulty.toLowerCase()} · Duration {formatClock(interview.durationSeconds)} · {interview.turns.length} turns
          </p>
        </div>

        <div className="flex items-center gap-3">
          {evaluation && (
            <div className="rounded-md border border-mint-700/30 bg-mint-500/10 px-4 py-2 text-right tabular-nums">
              <p className="text-[12px] text-text-muted">Overall score</p>
              <p className="font-display text-2xl font-semibold text-ink-950">{Math.round(evaluation.overallScore)}%</p>
            </div>
          )}
          <Button variant="secondary" size="sm" disabled={reEvaluate.isPending} onClick={() => reEvaluate.mutate()}>
            <RotateCcw aria-hidden className="size-3.5" />
            {reEvaluate.isPending ? "Re-evaluating…" : "Re-evaluate"}
          </Button>
        </div>
        {reEvaluate.isError && (
          <p role="alert" className="w-full text-[13px] text-status-danger">
            {reEvaluate.error.message}
          </p>
        )}
      </section>

      {evaluation && (
        <>
          <section className="rounded-lg border border-border bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[16px] font-semibold">Rubric breakdown</h2>
              <span className="text-[12px] text-text-muted">{evaluation.promptVersion}</span>
            </div>
            <dl className="mt-4 flex flex-col gap-3">
              {dimensions.map((d) => (
                <div key={d.label} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[13px]">
                    <dt className="font-medium text-text">
                      {d.label} <span className="text-text-muted">({d.weight})</span>
                    </dt>
                    <dd className={`font-semibold tabular-nums ${scoreText(d.score)}`}>{d.score}/100</dd>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-sm bg-surface-muted" aria-hidden>
                    <div className={`h-full rounded-sm ${barColor(d.score)}`} style={{ width: `${d.score}%` }} />
                  </div>
                </div>
              ))}
            </dl>
          </section>

          {evaluation.skillBreakdown.length > 0 && (
            <section className="rounded-lg border border-border bg-surface p-5">
              <h2 className="font-display text-[16px] font-semibold">Skills assessed</h2>
              <ul className="mt-3 divide-y divide-border">
                {evaluation.skillBreakdown.map((s) => (
                  <li key={s.skillSlug} className="flex flex-wrap items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <div className="max-w-xl">
                      <p className="text-[14px] font-medium text-text">{s.skillSlug}</p>
                      <p className="text-[13px] text-text-muted">{s.note}</p>
                    </div>
                    <span className={`text-[14px] font-semibold tabular-nums ${scoreText(s.score)}`}>{s.score}%</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-lg border border-border bg-surface p-5">
              <h2 className="font-display text-[16px] font-semibold">Strengths</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-text">
                {evaluation.strengths.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </section>

            <section className="rounded-lg border border-border bg-surface p-5">
              <h2 className="font-display text-[16px] font-semibold">Areas to improve</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-text">
                {evaluation.weaknesses.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </section>
          </div>

          <section className="rounded-lg border border-border bg-surface p-5">
            <h2 className="font-display text-[16px] font-semibold">Improvement plan</h2>
            <div className="mt-3">
              <StudyBrief markdown={evaluation.improvementPlanMd} />
            </div>
          </section>
        </>
      )}

      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="font-display text-[16px] font-semibold">Transcript</h2>
        {interview.turns.length === 0 ? (
          <p className="mt-2 text-[14px] text-text-muted">No turns were recorded for this session.</p>
        ) : (
          <ol className="mt-3 flex flex-col gap-3">
            {interview.turns.map((turn) => (
              <li key={turn.id} className="rounded-md border border-border bg-surface-muted p-3">
                <div className="flex items-center justify-between gap-2 text-[12px] text-text-muted">
                  <span className="font-semibold text-text">
                    {turn.speaker === "INTERVIEWER" ? interview.persona : "You"}
                  </span>
                  <span className="tabular-nums">
                    #{turn.sequenceNumber} · {formatClock(Math.floor(turn.startedOffsetMs / 1000))}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-text">{turn.transcriptText}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
