"use client";

import type { PrepDifficulty, PrepItemGradedDto, PrepItemPublicDto, PrepQuestionType, PrepSessionDetail } from "@axentra/contracts";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { useCreatePrepSession, useSavePrepResponse, useSubmitPrepSession } from "@/features/prep/api";
import { StudyBrief } from "@/features/prep/study-brief";

const TYPE_LABEL: Record<PrepQuestionType, string> = {
  MCQ: "Multiple choice",
  SHORT_ANSWER: "Short answer",
  SYSTEM_DESIGN: "System design",
  CODE_REVIEW: "Code review",
  BEHAVIORAL: "Behavioral",
};

const scoreTone = (score: number | null) => {
  if (score === null) return "border-border bg-surface-muted text-text-muted";
  if (score >= 80) return "border-mint-700/30 bg-mint-500/10 text-mint-700";
  if (score >= 50) return "border-status-warning/30 bg-status-warning/5 text-status-warning";
  return "border-status-danger/30 bg-status-danger/5 text-status-danger";
};

function QuestionEditor({
  item,
  saving,
  saveError,
  onSave,
  registerFlush,
}: {
  item: PrepItemPublicDto;
  saving: boolean;
  saveError?: string;
  onSave: (itemId: string, userResponse: string) => Promise<unknown>;
  registerFlush: (fn: (() => Promise<void>) | null) => void;
}) {
  const [draft, setDraft] = useState(item.userResponse ?? "");
  const draftRef = useRef(draft);
  const lastSent = useRef(item.userResponse ?? "");
  const onSaveRef = useRef(onSave);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    draftRef.current = draft;
    onSaveRef.current = onSave;
  });

  useEffect(() => {
    const flush = async () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (draftRef.current !== lastSent.current) {
        const next = draftRef.current;
        lastSent.current = next;
        await onSaveRef.current(item.id, next);
      }
    };
    registerFlush(flush);
    return () => {
      registerFlush(null);
      if (timer.current) clearTimeout(timer.current);
      if (draftRef.current !== lastSent.current) {
        void onSaveRef.current(item.id, draftRef.current);
      }
    };
  }, [item.id, registerFlush]);

  const commit = (next: string) => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (next === lastSent.current) return;
    lastSent.current = next;
    void onSave(item.id, next);
  };

  if (item.questionType === "MCQ" && item.options) {
    return (
      <fieldset className="flex flex-col gap-2.5">
        <legend className="text-[13px] font-medium text-text-muted">Choose one answer</legend>
        {item.options.map((opt) => {
          const selected = draft === opt;
          return (
            <label
              key={opt}
              className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 text-[14px] transition-colors ${
                selected ? "border-mint-700/50 bg-mint-500/10 text-text" : "border-border bg-surface hover:bg-surface-muted"
              }`}
            >
              <input
                type="radio"
                name={`mcq-${item.id}`}
                value={opt}
                checked={selected}
                onChange={() => {
                  setDraft(opt);
                  commit(opt);
                }}
                className="mt-1 accent-ink-950"
              />
              <span>{opt}</span>
            </label>
          );
        })}
        {saveError && (
          <p role="alert" className="text-[13px] text-status-danger">
            {saveError}
          </p>
        )}
      </fieldset>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <TextAreaField
        label="Your answer"
        rows={6}
        maxLength={8000}
        placeholder="Write your reasoning, trade-offs, or solution…"
        value={draft}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => commit(next), 700);
        }}
        onBlur={() => commit(draft)}
        error={saveError}
        hint={saving ? "Saving…" : item.userResponse && draft === item.userResponse ? "Autosaved" : "Autosaves as you type"}
      />
    </div>
  );
}

function GradedResultPanel({ item }: { item: PrepItemGradedDto }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-muted px-3 py-2">
        <span className="text-[13px] font-medium text-text">Score</span>
        <span className={`rounded-sm border px-2 py-0.5 text-[13px] font-semibold tabular-nums ${scoreTone(item.score)}`}>
          {item.score !== null ? `${item.score}/100` : "Pending"}
        </span>
      </div>

      {item.questionType === "MCQ" && item.options ? (
        <ul className="flex flex-col gap-2">
          {item.options.map((opt) => {
            const picked = item.userResponse?.trim() === opt;
            const correct = item.referenceAnswer.trim() === opt;
            return (
              <li
                key={opt}
                className={`flex items-center justify-between gap-2 rounded-md border p-3 text-[14px] ${
                  correct
                    ? "border-mint-700/40 bg-mint-500/10 text-text"
                    : picked
                      ? "border-status-danger/40 bg-status-danger/5 text-text"
                      : "border-border bg-surface text-text-muted"
                }`}
              >
                <span>{opt}</span>
                <span className="text-[12px] font-medium">
                  {correct && picked ? "Your answer · Correct" : correct ? "Correct answer" : picked ? "Your answer" : ""}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-border bg-surface-muted p-3">
            <p className="text-[12px] font-medium text-text-muted">Your answer</p>
            <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-text">{item.userResponse || "No response submitted."}</p>
          </div>
          <div className="rounded-md border border-mint-700/30 bg-mint-500/5 p-3">
            <p className="text-[12px] font-medium text-mint-700">Reference answer</p>
            <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-text">{item.referenceAnswer}</p>
          </div>
        </div>
      )}

      {item.aiFeedback && (
        <div className="rounded-md border border-border bg-surface p-3">
          <p className="text-[12px] font-medium text-text-muted">Feedback</p>
          <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-text">{item.aiFeedback}</p>
        </div>
      )}
    </div>
  );
}

export function PrepSessionView({
  session,
  onRetried,
}: {
  session: PrepSessionDetail;
  onRetried: (nextId: string) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [submitKey, setSubmitKey] = useState(() => crypto.randomUUID());
  const flushRef = useRef<(() => Promise<void>) | null>(null);
  const registerFlush = useCallback((fn: (() => Promise<void>) | null) => {
    flushRef.current = fn;
  }, []);
  const save = useSavePrepResponse(session.id);
  const submit = useSubmitPrepSession(session.id);
  const retry = useCreatePrepSession();

  if (session.status === "GENERATING") {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" aria-live="polite" className="rounded-lg border border-border bg-surface p-4">
          <p className="font-display text-[15px] font-semibold">Generating study brief and drill questions…</p>
          <p className="mt-1 text-[13px] text-text-muted">{session.title}</p>
        </div>
        <div className="h-44 animate-pulse rounded-lg bg-border/60" />
        <div className="h-64 animate-pulse rounded-lg bg-border/60" />
      </div>
    );
  }

  if (session.status === "FAILED") {
    const hasItems = session.items.length > 0;
    const canRetryGeneration =
      (session.mode === "TOPIC_BASED" && Boolean(session.topicQuery)) ||
      session.mode === "GENERIC" ||
      (session.mode === "JOB_POST_BASED" && Boolean(session.jobApplicationId));
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-status-danger/40 bg-surface p-6">
        <h2 className="font-display text-lg font-semibold">{hasItems ? "Grading failed" : "Prep generation failed"}</h2>
        <p className="text-[15px] text-text-muted">{session.errorMessage ?? "An error occurred while processing this session."}</p>
        {hasItems ? (
          <Button variant="secondary" disabled={submit.isPending} onClick={() => submit.mutate(crypto.randomUUID())}>
            {submit.isPending ? "Retrying…" : "Retry grading"}
          </Button>
        ) : (
          canRetryGeneration && (
            <Button
              variant="secondary"
              disabled={retry.isPending}
              onClick={() =>
                retry.mutate(
                  {
                    mode: session.mode,
                    ...(session.mode === "TOPIC_BASED" && { topicQuery: session.topicQuery! }),
                    ...(session.mode === "JOB_POST_BASED" && { jobApplicationId: session.jobApplicationId! }),
                    difficulty: session.difficulty as PrepDifficulty,
                    key: crypto.randomUUID(),
                  },
                  { onSuccess: (next) => onRetried(next.id) },
                )
              }
            >
              {retry.isPending ? "Retrying…" : "Retry drill"}
            </Button>
          )
        )}
      </div>
    );
  }

  const items = session.items;
  const current = items[activeIndex] ?? items[0];
  const answeredCount = items.filter((i) => Boolean(i.userResponse?.trim())).length;

  const handleSubmitSession = async () => {
    await flushRef.current?.();
    submit.mutate(submitKey, { onError: () => setSubmitKey(crypto.randomUUID()) });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4">
        <div>
          <h2 className="font-display text-lg font-semibold">{session.title}</h2>
          <p className="text-[13px] text-text-muted">
            {session.difficulty.toLowerCase()} · {items.length} questions
          </p>
        </div>
        <div className="flex items-center gap-3 tabular-nums">
          {session.status === "GRADED" && session.overallScore !== null ? (
            <div className="rounded-md border border-mint-700/30 bg-mint-500/10 px-3 py-1.5">
              <span className="text-[13px] text-text-muted">Score </span>
              <span className="font-display text-[16px] font-semibold text-ink-950">{Math.round(session.overallScore)}%</span>
            </div>
          ) : (
            <span aria-live="polite" className="text-[13px] text-text-muted">
              {save.isPending ? "Saving…" : `${answeredCount} of ${items.length} answered`}
            </span>
          )}
          {session.status === "IN_PROGRESS" && (
            <Button disabled={submit.isPending || save.isPending} onClick={() => void handleSubmitSession()}>
              {submit.isPending ? "Submitting…" : "Submit for grading"}
            </Button>
          )}
        </div>
      </div>

      {submit.isError && (
        <p role="alert" className="text-[13px] text-status-danger">
          {submit.error.message}
        </p>
      )}

      {session.status === "SUBMITTED" && (
        <div role="status" aria-live="polite" className="rounded-lg border border-status-info/30 bg-status-info/5 p-4">
          <p className="font-display text-[15px] font-semibold text-text">Grading your responses…</p>
          <p className="mt-1 text-[13px] text-text-muted">MCQs are scored immediately and open answers are reviewed with feedback.</p>
        </div>
      )}

      {session.studyBriefMd && (
        <details open={session.status === "IN_PROGRESS"} className="rounded-lg border border-border bg-surface p-4">
          <summary className="cursor-pointer font-display text-[15px] font-semibold text-text">Study brief</summary>
          <div className="mt-3 border-t border-border pt-3">
            <StudyBrief markdown={session.studyBriefMd} />
          </div>
        </details>
      )}

      {current && (
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
          <div role="tablist" aria-label="Prep questions" className="flex flex-wrap gap-1.5 border-b border-border pb-3">
            {items.map((item, idx) => {
              const active = idx === activeIndex;
              const answered = Boolean(item.userResponse?.trim());
              const gradedScore = "score" in item ? item.score : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveIndex(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-ink-950 ${
                    active
                      ? "bg-ink-950 text-white"
                      : session.status === "GRADED"
                        ? `border ${scoreTone(gradedScore)}`
                        : answered
                          ? "border border-mint-700/30 bg-mint-500/10 text-ink-950"
                          : "border border-border bg-surface-muted text-text-muted hover:text-text"
                  }`}
                >
                  {session.status !== "GRADED" && answered && <Check aria-hidden className="size-3.5" />}
                  Q{idx + 1}
                  {session.status === "GRADED" && gradedScore !== null && <span>· {gradedScore}%</span>}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="rounded-sm border border-border bg-surface-muted px-2 py-0.5 font-medium text-text">
              {TYPE_LABEL[current.questionType]}
            </span>
            {current.skillTagSlug && (
              <span className="rounded-sm border border-border bg-surface px-2 py-0.5 text-text-muted">{current.skillTagSlug}</span>
            )}
          </div>

          <p className="whitespace-pre-wrap text-[15px] font-medium leading-relaxed text-text">{current.promptText}</p>

          {session.status === "IN_PROGRESS" ? (
            <QuestionEditor
              key={current.id}
              item={current}
              saving={save.isPending}
              saveError={save.isError ? save.error.message : undefined}
              onSave={(itemId, userResponse) => save.mutateAsync({ itemId, userResponse })}
              registerFlush={registerFlush}
            />
          ) : session.status === "GRADED" ? (
            <GradedResultPanel item={session.items[activeIndex] ?? session.items[0]!} />
          ) : (
            <div className="rounded-md border border-border bg-surface-muted p-3 text-[14px] text-text">
              <p className="text-[12px] font-medium text-text-muted">Your submitted answer</p>
              <p className="mt-1 whitespace-pre-wrap">{current.userResponse || "No response provided"}</p>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border pt-3">
            <Button variant="secondary" size="sm" disabled={activeIndex === 0} onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}>
              <ChevronLeft aria-hidden className="size-4" /> Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={activeIndex >= items.length - 1}
              onClick={() => setActiveIndex((i) => Math.min(items.length - 1, i + 1))}
            >
              Next <ChevronRight aria-hidden className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
