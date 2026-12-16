"use client";

import type { SkillMastery } from "@axentra/contracts";
import { BookOpen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useCreatePrepSession } from "@/features/prep/api";
import { useSkillMasteries } from "./api";

const MAX_WEAK_SPOTS = 5;

const barTone = (score: number) => {
  if (score < 60) return "bg-status-danger";
  if (score < 80) return "bg-status-warning";
  return "bg-mint-500";
};

export function WeakSpotsCard() {
  const router = useRouter();
  const skills = useSkillMasteries();
  const createSession = useCreatePrepSession();
  const [launchingSlug, setLaunchingSlug] = useState<string | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);

  const items = (skills.data ?? []).slice(0, MAX_WEAK_SPOTS);
  const totalCount = skills.data?.length ?? 0;

  const launchTopicDrill = (skill: SkillMastery) => {
    const raw = skill.displayName.trim();
    const topicQuery = raw.length >= 2 ? raw : `${raw} fundamentals`;

    setLaunchingSlug(skill.skillTagSlug);
    setLaunchError(null);
    createSession.mutate(
      {
        mode: "TOPIC_BASED",
        topicQuery,
        difficulty: "MEDIUM",
        key: crypto.randomUUID(),
      },
      {
        onSuccess: (session) => router.push(`/prep/${session.id}`),
        onError: (err) => {
          setLaunchingSlug(null);
          setLaunchError(err instanceof Error ? err.message : "Could not start prep drill");
        },
      },
    );
  };

  return (
    <section aria-labelledby="weak-spots-title" className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="weak-spots-title" className="font-display text-lg font-semibold">
              Weak-spot skills
            </h2>
            <p className="text-[13px] text-text-muted">Lowest EWMA mastery tags, ready for one-click focused drills.</p>
          </div>
          {totalCount > 0 && (
            <span className="shrink-0 text-[12px] font-medium tabular-nums text-text-muted">
              {totalCount} {totalCount === 1 ? "skill" : "skills"}
            </span>
          )}
        </div>

        {launchError && (
          <div role="alert" className="mt-3 rounded-md border border-status-danger/30 bg-status-danger/5 px-3 py-2 text-[12px] text-status-danger">
            {launchError}
          </div>
        )}

        {skills.isPending ? (
          <div role="status" aria-label="Loading skill mastery" className="mt-4 h-40 animate-pulse rounded-md bg-surface-muted" />
        ) : skills.isError ? (
          <div role="alert" className="mt-4 flex items-center gap-3 text-[13px] text-status-danger">
            Could not load skills: {skills.error.message}
            <Button variant="secondary" size="sm" onClick={() => skills.refetch()}>
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <p className="mt-4 text-[13px] text-text-muted">
            Skill mastery tracks automatically as you finish{" "}
            <Link href="/prep" className="font-medium text-mint-700 underline-offset-2 hover:underline">
              prep drills
            </Link>{" "}
            and{" "}
            <Link href="/interviews" className="font-medium text-mint-700 underline-offset-2 hover:underline">
              voice interviews
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {items.map((skill) => {
              const clamped = Math.max(0, Math.min(100, skill.ewmaScore));
              const isLaunching = launchingSlug === skill.skillTagSlug && createSession.isPending;

              return (
                <li key={skill.skillTagSlug} className="flex items-center justify-between gap-4 rounded-md border border-border bg-surface-muted/30 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-ink-950">{skill.displayName}</span>
                      <span className="shrink-0 text-[12px] font-medium tabular-nums text-ink-950">
                        {skill.ewmaScore.toFixed(1)}
                        <span className="text-text-muted"> / 100</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
                      <div className={`h-full rounded-full ${barTone(clamped)}`} style={{ width: `${clamped}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] tabular-nums text-text-muted">
                      {skill.sampleCount} {skill.sampleCount === 1 ? "sample" : "samples"}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={createSession.isPending}
                    aria-label={`Drill ${skill.displayName}`}
                    onClick={() => launchTopicDrill(skill)}
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    {isLaunching ? "Starting…" : "Drill"}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {totalCount > MAX_WEAK_SPOTS && (
        <p className="mt-4 text-[12px] text-text-muted">
          Showing the {MAX_WEAK_SPOTS} lowest-scoring skills out of {totalCount}.
        </p>
      )}
    </section>
  );
}
