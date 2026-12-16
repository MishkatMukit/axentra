"use client";

import type { PrepDifficulty, PrepItemPublicDto, PrepQuestionType, PrepSessionDetail } from "@axentra/contracts";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { useCreatePrepSession, useSavePrepResponse } from "@/features/prep/api";
import { StudyBrief } from "@/features/prep/study-brief";

const TYPE_LABEL: Record<PrepQuestionType, string> = {
  MCQ: "Multiple choice",
  SHORT_ANSWER: "Short answer",
  SYSTEM_DESIGN: "System design",
  CODE_REVIEW: "Code review",
  BEHAVIORAL: "Behavioral",
};

function QuestionEditor({
  item,
  saving,
  saveError,
  onSave,
}: {
  item: PrepItemPublicDto;
  saving: boolean;
  saveError?: string;
  onSave: (itemId: string, userResponse: string) => void;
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
    return () => {
      if (timer.current) clearTimeout(timer.current);
      if (draftRef.current !== lastSent.current) {
        onSaveRef.current(item.id, draftRef.current);
      }
    };
  }, [item.id]);

  const commit = (next: string) => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (next === lastSent.current) return;
    lastSent.current = next;
    onSave(item.id, next);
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

export function PrepSessionView({
  session,
  onRetried,
}: {
  session: PrepSessionDetail;
  onRetried: (nextId: string) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const save = useSavePrepResponse(session.id);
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
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-status-danger/40 bg-surface p-6">
        <h2 className="font-display text-lg font-semibold">Prep generation failed</h2>
        <p className="text-[15px] text-text-muted">{session.errorMessage ?? "Could not generate questions for this session."}</p>
        {session.mode === "TOPIC_BASED" && session.topicQuery && (
          <Button
            variant="secondary"
            disabled={retry.isPending}
            onClick={() =>
              retry.mutate(
                {
                  mode: "TOPIC_BASED",
                  topicQuery: session.topicQuery!,
                  difficulty: session.difficulty as PrepDifficulty,
                  key: crypto.randomUUID(),
                },
                { onSuccess: (next) => onRetried(next.id) },
              )
            }
          >
            {retry.isPending ? "Retrying…" : "Retry topic drill"}
          </Button>
        )}
      </div>
    );
  }

  const items = session.items;
  const current = items[activeIndex] ?? items[0];
  const answeredCount = items.filter((i) => Boolean(i.userResponse?.trim())).length;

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
          <span aria-live="polite" className="text-[13px] text-text-muted">
            {save.isPending ? "Saving…" : `${answeredCount} of ${items.length} answered`}
          </span>
        </div>
      </div>

      {session.studyBriefMd && (
        <details open className="rounded-lg border border-border bg-surface p-4">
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
                      : answered
                        ? "border border-mint-700/30 bg-mint-500/10 text-ink-950"
                        : "border border-border bg-surface-muted text-text-muted hover:text-text"
                  }`}
                >
                  {answered && <Check aria-hidden className="size-3.5" />}
                  Q{idx + 1}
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
              onSave={(itemId, userResponse) => save.mutate({ itemId, userResponse })}
            />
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
