"use client";

import { PREP_DIFFICULTIES, PREP_MODES, type PrepDifficulty, type PrepMode, type SessionStatus } from "@axentra/contracts";
import { BookOpen } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { useApplications } from "@/features/applications/api";
import { useCreatePrepSession, usePrepSessions } from "@/features/prep/api";

const MODE_LABEL: Record<PrepMode, string> = {
  TOPIC_BASED: "Topic",
  GENERIC: "Generic",
  JOB_POST_BASED: "Job post",
};

const STATUS_STYLE: Record<SessionStatus, { label: string; cls: string }> = {
  GENERATING: { label: "Generating", cls: "border-status-info/30 bg-status-info/5 text-status-info" },
  IN_PROGRESS: { label: "In progress", cls: "border-status-warning/30 bg-status-warning/5 text-status-warning" },
  SUBMITTED: { label: "Grading", cls: "border-status-info/30 bg-status-info/5 text-status-info" },
  GRADED: { label: "Graded", cls: "border-mint-700/30 bg-mint-500/10 text-mint-700" },
  FAILED: { label: "Failed", cls: "border-status-danger/30 bg-status-danger/5 text-status-danger" },
};

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

function PrepLauncher() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialModeParam = searchParams.get("mode");
  const initialAppParam = searchParams.get("applicationId") ?? "";
  const initialTopicParam = searchParams.get("topic") ?? "";
  const initialMode: PrepMode =
    initialModeParam === "GENERIC" || initialModeParam === "JOB_POST_BASED" || initialModeParam === "TOPIC_BASED"
      ? initialModeParam
      : "TOPIC_BASED";

  const create = useCreatePrepSession();
  const applications = useApplications({ page: 1, limit: 100 });

  const [mode, setMode] = useState<PrepMode>(initialMode);
  const [topicQuery, setTopicQuery] = useState(initialTopicParam);
  const [jobApplicationId, setJobApplicationId] = useState(initialAppParam);
  const [difficulty, setDifficulty] = useState<PrepDifficulty>("MEDIUM");
  const [idemKey, setIdemKey] = useState(() => crypto.randomUUID());

  const jdApps = (applications.data?.items ?? []).filter((a) => a.hasJobDescription);
  const canSubmit =
    !create.isPending &&
    (mode === "GENERIC" ||
      (mode === "TOPIC_BASED" && topicQuery.trim().length >= 2) ||
      (mode === "JOB_POST_BASED" && Boolean(jobApplicationId)));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    create.mutate(
      {
        mode,
        ...(mode === "TOPIC_BASED" && { topicQuery: topicQuery.trim() }),
        ...(mode === "JOB_POST_BASED" && { jobApplicationId }),
        difficulty,
        key: idemKey,
      },
      {
        onSuccess: (s) => router.push(`/prep/${s.id}`),
        onError: () => setIdemKey(crypto.randomUUID()),
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-[16px] font-semibold">Start a drill</h2>
          <p className="text-[13px] text-text-muted">
            {mode === "TOPIC_BASED"
              ? "Generate a concise study brief and 5–10 escalating questions on a focused topic."
              : mode === "GENERIC"
                ? "Practice across DSA patterns, System Design, Behavioral STAR, and Core CS fundamentals, biased toward your weakest tracked skills."
                : "Target a saved application's parsed JD skills and any missing keywords from resume tailoring."}
          </p>
        </div>
        <div role="group" aria-label="Prep mode" className="grid grid-cols-3 rounded-md border border-border bg-surface-muted p-0.5 lg:inline-flex">
          {PREP_MODES.map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setMode(m);
                  setIdemKey(crypto.randomUUID());
                }}
                className={`rounded-sm px-3 py-1 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ink-950 ${
                  active ? "bg-ink-950 text-white" : "text-text-muted hover:text-text"
                }`}
              >
                {MODE_LABEL[m]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
        {mode === "TOPIC_BASED" ? (
          <TextField
            label="Topic"
            placeholder="PostgreSQL Indexing & Query Plans"
            value={topicQuery}
            onChange={(e) => {
              setTopicQuery(e.target.value);
              setIdemKey(crypto.randomUUID());
            }}
            minLength={2}
            maxLength={200}
            required
          />
        ) : mode === "JOB_POST_BASED" ? (
          <SelectField
            label="Application"
            value={jobApplicationId}
            onChange={(e) => {
              setJobApplicationId(e.target.value);
              setIdemKey(crypto.randomUUID());
            }}
            hint={jdApps.length === 0 ? "Paste a job description on an application first." : undefined}
          >
            <option value="">Select an application with a job description…</option>
            {jdApps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.companyName} — {a.position}
              </option>
            ))}
          </SelectField>
        ) : (
          <div className="rounded-md border border-border bg-surface-muted px-3 py-2 text-[13px] text-text-muted">
            Core tracks: DSA patterns, System Design, Behavioral STAR, Core CS
          </div>
        )}

        <SelectField
          label="Difficulty"
          value={difficulty}
          onChange={(e) => {
            setDifficulty(e.target.value as PrepDifficulty);
            setIdemKey(crypto.randomUUID());
          }}
        >
          {PREP_DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {d.charAt(0) + d.slice(1).toLowerCase()}
            </option>
          ))}
        </SelectField>

        <Button type="submit" disabled={!canSubmit}>
          {create.isPending ? "Starting…" : `Start ${MODE_LABEL[mode].toLowerCase()} drill`}
        </Button>
      </div>

      {create.isError && (
        <p role="alert" className="text-[13px] text-status-danger">
          {create.error.message}
        </p>
      )}
    </form>
  );
}

export default function PrepPage() {
  const sessions = usePrepSessions();

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">Practice</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-ink-950">Prep drills</h1>
      </div>

      <Suspense fallback={<div className="h-36 animate-pulse rounded-lg bg-border/60" />}>
        <PrepLauncher />
      </Suspense>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-semibold">Sessions</h2>
        {sessions.isPending ? (
          <div role="status" aria-label="Loading prep sessions" className="h-32 animate-pulse rounded-lg bg-border/60" />
        ) : sessions.isError ? (
          <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
            <p className="text-[15px]">Could not load prep sessions: {sessions.error.message}</p>
            <Button variant="secondary" onClick={() => sessions.refetch()}>
              Try again
            </Button>
          </div>
        ) : sessions.data.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-6 text-[15px] text-text-muted">
            No prep sessions yet. Start a drill above to build your first study brief and practice set.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sessions.data.map((s) => {
              const badge = STATUS_STYLE[s.status];
              return (
                <li key={s.id}>
                  <Link
                    href={`/prep/${s.id}`}
                    className="flex flex-col items-start justify-between gap-3 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center hover:border-ink-950/30 focus-visible:outline-2 focus-visible:outline-ink-950"
                  >
                    <div className="flex items-center gap-3">
                      <BookOpen aria-hidden className="size-5 shrink-0 text-text-muted" />
                      <div>
                        <p className="font-medium text-text">{s.title}</p>
                        <p className="text-[13px] text-text-muted tabular-nums">
                          {MODE_LABEL[s.mode]} · {s.difficulty.toLowerCase()} · {s.itemCount} questions · {shortDate(s.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      {s.overallScore !== null && <span className="font-display text-[15px] font-semibold">{Math.round(s.overallScore)}%</span>}
                      <span className={`rounded-sm border px-2 py-0.5 text-[12px] font-medium ${badge.cls}`}>{badge.label}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
