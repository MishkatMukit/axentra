"use client";

import { PREP_DIFFICULTIES, type PrepDifficulty, type SessionStatus } from "@axentra/contracts";
import { BookOpen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { useCreatePrepSession, usePrepSessions } from "@/features/prep/api";

const STATUS_STYLE: Record<SessionStatus, { label: string; cls: string }> = {
  GENERATING: { label: "Generating", cls: "border-status-info/30 bg-status-info/5 text-status-info" },
  IN_PROGRESS: { label: "In progress", cls: "border-status-warning/30 bg-status-warning/5 text-status-warning" },
  SUBMITTED: { label: "Grading", cls: "border-status-info/30 bg-status-info/5 text-status-info" },
  GRADED: { label: "Graded", cls: "border-mint-700/30 bg-mint-500/10 text-mint-700" },
  FAILED: { label: "Failed", cls: "border-status-danger/30 bg-status-danger/5 text-status-danger" },
};

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export default function PrepPage() {
  const router = useRouter();
  const sessions = usePrepSessions();
  const create = useCreatePrepSession();
  const [topicQuery, setTopicQuery] = useState("");
  const [difficulty, setDifficulty] = useState<PrepDifficulty>("MEDIUM");
  const [idemKey, setIdemKey] = useState(() => crypto.randomUUID());

  const submitTopic = (e: FormEvent) => {
    e.preventDefault();
    const clean = topicQuery.trim();
    if (clean.length < 2) return;
    create.mutate(
      { mode: "TOPIC_BASED", topicQuery: clean, difficulty, key: idemKey },
      {
        onSuccess: (s) => router.push(`/prep/${s.id}`),
        onError: () => setIdemKey(crypto.randomUUID()),
      },
    );
  };

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">Prep</h1>
      </div>

      <form onSubmit={submitTopic} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
        <div>
          <h2 className="font-display text-[16px] font-semibold">Topic drill</h2>
          <p className="text-[13px] text-text-muted">Generate a concise study brief and 5–10 escalating questions on a focused topic.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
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
          <Button type="submit" disabled={create.isPending || topicQuery.trim().length < 2}>
            {create.isPending ? "Starting…" : "Start topic drill"}
          </Button>
        </div>
        {create.isError && (
          <p role="alert" className="text-[13px] text-status-danger">
            {create.error.message}
          </p>
        )}
      </form>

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
            No prep sessions yet. Start a topic drill above to build your first study brief and practice set.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sessions.data.map((s) => {
              const badge = STATUS_STYLE[s.status];
              return (
                <li key={s.id}>
                  <Link
                    href={`/prep/${s.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4 hover:border-ink-950/30 focus-visible:outline-2 focus-visible:outline-ink-950"
                  >
                    <div className="flex items-center gap-3">
                      <BookOpen aria-hidden className="size-5 shrink-0 text-text-muted" />
                      <div>
                        <p className="font-medium text-text">{s.title}</p>
                        <p className="text-[13px] text-text-muted tabular-nums">
                          {s.mode === "TOPIC_BASED" ? "Topic" : s.mode === "JOB_POST_BASED" ? "Job post" : "Generic"} ·{" "}
                          {s.difficulty.toLowerCase()} · {s.itemCount} questions · {shortDate(s.createdAt)}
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
