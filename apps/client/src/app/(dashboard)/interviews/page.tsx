"use client";

import {
  INTERVIEW_DIFFICULTIES,
  INTERVIEW_MODES,
  type InterviewDifficulty,
  type InterviewMode,
  type InterviewState,
} from "@axentra/contracts";
import { Mic } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { useApplications } from "@/features/applications/api";
import { useInterviews, useProvisionInterview } from "@/features/interviews/api";
import { stashProvisionPayload } from "@/features/interviews/turn-buffer";
import { useResumes } from "@/features/resumes/api";

const MODE_LABEL: Record<InterviewMode, string> = {
  TOPIC_BASED: "Topic",
  GENERIC: "Generic",
  JOB_POST_BASED: "Job post",
};

const STATE_STYLE: Record<InterviewState, { label: string; cls: string }> = {
  PROVISIONED: { label: "Ready", cls: "border-status-info/30 bg-status-info/5 text-status-info" },
  LIVE: { label: "Live", cls: "border-mint-700/40 bg-mint-500/10 text-mint-700" },
  COMPLETED: { label: "Queued", cls: "border-status-warning/30 bg-status-warning/5 text-status-warning" },
  EVALUATING: { label: "Evaluating", cls: "border-status-info/30 bg-status-info/5 text-status-info" },
  EVALUATED: { label: "Evaluated", cls: "border-mint-700/30 bg-mint-500/10 text-mint-700" },
  FAILED: { label: "Failed", cls: "border-status-danger/30 bg-status-danger/5 text-status-danger" },
};

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export default function InterviewsPage() {
  const router = useRouter();
  const interviews = useInterviews();
  const provision = useProvisionInterview();
  const applications = useApplications({ page: 1, limit: 100 });
  const resumes = useResumes();

  const [mode, setMode] = useState<InterviewMode>("GENERIC");
  const [persona, setPersona] = useState("Senior Software Engineer");
  const [topic, setTopic] = useState("");
  const [jobApplicationId, setJobApplicationId] = useState("");
  const [resumeVersionId, setResumeVersionId] = useState("");
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>("MEDIUM");
  const [targetDurationSec, setTargetDurationSec] = useState(600);
  const [idemKey, setIdemKey] = useState(() => crypto.randomUUID());

  const jdApps = (applications.data?.items ?? []).filter((a) => a.hasJobDescription);
  const resumeVersions = (resumes.data ?? []).filter((d) => d.latestVersion).map((d) => ({ id: d.latestVersion!.id, label: `${d.title} (v${d.latestVersion!.versionNumber})` }));

  const canStart =
    !provision.isPending &&
    persona.trim().length >= 2 &&
    (mode === "GENERIC" || (mode === "TOPIC_BASED" && topic.trim().length >= 2) || (mode === "JOB_POST_BASED" && Boolean(jobApplicationId)));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canStart) return;
    provision.mutate(
      {
        mode,
        persona: persona.trim(),
        ...(mode === "TOPIC_BASED" && { topic: topic.trim() }),
        ...(mode === "JOB_POST_BASED" && { jobApplicationId }),
        ...(resumeVersionId && { resumeVersionId }),
        difficulty,
        targetDurationSec,
        key: idemKey,
      },
      {
        onSuccess: (res) => {
          stashProvisionPayload(res.interview.id, {
            ephemeralToken: res.voiceSession.ephemeralToken,
            model: res.voiceSession.model,
            voiceName: res.voiceSession.voiceName,
            wsTicket: res.wsTicket,
          });
          router.push(`/interviews/${res.interview.id}`);
        },
        onError: () => setIdemKey(crypto.randomUUID()),
      },
    );
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">Speaking practice</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-ink-950">Mock interviews</h1>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-display text-[16px] font-semibold">Start a voice interview</h2>
            <p className="text-[13px] text-text-muted">Live bidirectional audio via Gemini Live with automatic transcript capture and rubric scoring.</p>
          </div>
          <div role="group" aria-label="Interview mode" className="grid grid-cols-3 rounded-md border border-border bg-surface-muted p-0.5 lg:inline-flex">
            {INTERVIEW_MODES.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  setIdemKey(crypto.randomUUID());
                }}
                className={`rounded-sm px-3 py-1 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ink-950 ${
                  mode === m ? "bg-ink-950 text-white" : "text-text-muted hover:text-text"
                }`}
              >
                {MODE_LABEL[m]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Interviewer persona"
            value={persona}
            onChange={(e) => setPersona(e.target.value)}
            minLength={2}
            maxLength={80}
            required
          />
          <SelectField
            label="Duration"
            value={String(targetDurationSec)}
            onChange={(e) => setTargetDurationSec(Number(e.target.value))}
          >
            <option value="300">5 minutes</option>
            <option value="600">10 minutes</option>
            <option value="900">15 minutes</option>
            <option value="1200">20 minutes</option>
          </SelectField>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {mode === "TOPIC_BASED" ? (
            <TextField
              label="Topic"
              placeholder="Distributed caching and invalidation"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              minLength={2}
              maxLength={200}
              required
            />
          ) : mode === "JOB_POST_BASED" ? (
            <SelectField label="Target application" value={jobApplicationId} onChange={(e) => setJobApplicationId(e.target.value)}>
              <option value="">Select application with JD…</option>
              {jdApps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.companyName} — {a.position}
                </option>
              ))}
            </SelectField>
          ) : (
            <div className="flex items-center rounded-md border border-border bg-surface-muted px-3 py-2 text-[13px] text-text-muted">
              Covers problem solving, system design, and behavioral depth.
            </div>
          )}

          <SelectField label="Resume context (optional)" value={resumeVersionId} onChange={(e) => setResumeVersionId(e.target.value)}>
            <option value="">No resume attached</option>
            {resumeVersions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </SelectField>

          <SelectField label="Difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value as InterviewDifficulty)}>
            {INTERVIEW_DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d.charAt(0) + d.slice(1).toLowerCase()}
              </option>
            ))}
          </SelectField>
        </div>

        <div className="flex items-center justify-between gap-3">
          {provision.isError ? (
            <p role="alert" className="text-[13px] text-status-danger">
              {provision.error.message}
            </p>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={!canStart}>
            <Mic aria-hidden className="size-4" />
            {provision.isPending ? "Provisioning…" : "Start interview"}
          </Button>
        </div>
      </form>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-semibold">Past interviews</h2>
        {interviews.isPending ? (
          <div role="status" aria-label="Loading interviews" className="h-32 animate-pulse rounded-lg bg-border/60" />
        ) : interviews.isError ? (
          <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
            <p className="text-[15px]">Could not load interviews: {interviews.error.message}</p>
            <Button variant="secondary" onClick={() => interviews.refetch()}>
              Try again
            </Button>
          </div>
        ) : interviews.data.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-6 text-[15px] text-text-muted">
            No mock interviews yet. Start a 10-minute session above to practice live speaking and receive a rubric scorecard.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {interviews.data.map((item) => {
              const badge = STATE_STYLE[item.state];
              return (
                <li key={item.id}>
                  <Link
                    href={`/interviews/${item.id}`}
                    className="flex flex-col items-start justify-between gap-3 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center hover:border-ink-950/30 focus-visible:outline-2 focus-visible:outline-ink-950"
                  >
                    <div>
                      <p className="font-medium text-text">
                        {item.persona} · {MODE_LABEL[item.mode]}
                        {item.topic ? ` (${item.topic})` : ""}
                      </p>
                      <p className="text-[13px] text-text-muted tabular-nums">
                        {item.difficulty.toLowerCase()} · {item.turnCount} turns · {shortDate(item.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      {item.overallScore !== null && <span className="font-display text-[15px] font-semibold">{Math.round(item.overallScore)}%</span>}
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
