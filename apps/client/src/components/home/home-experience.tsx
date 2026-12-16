"use client";

import { ArrowDown, ArrowRight, BookOpen, Briefcase, CalendarCheck, FileText, LineChart, Mic } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { TideReveal } from "@/components/motion/tide-reveal";

const PILLARS = [
  {
    icon: Briefcase,
    title: "Pipeline & Kanban",
    detail: "Track every application with atomic stage history and funnel conversion telemetry.",
  },
  {
    icon: FileText,
    title: "Grounded CV Studio",
    detail: "Tailor master bullets against parsed JDs without ever inventing missing skills.",
  },
  {
    icon: BookOpen,
    title: "Three-Mode Prep",
    detail: "Topic study briefs, generic drills weighted by weak spots, and job-post questions.",
  },
  {
    icon: Mic,
    title: "Voice Mock Interviews",
    detail: "Live WebRTC audio conversations that resume across reloads and score 5 dimensions.",
  },
  {
    icon: CalendarCheck,
    title: "Habits & Readiness",
    detail: "Timezone-aware check-ins that roll into your 14-day Career Readiness score.",
  },
  {
    icon: LineChart,
    title: "EWMA Weak-Spot Loop",
    detail: "Every graded drill and interview updates skill mastery and next practice targets.",
  },
] as const;

export function HomeExperience({ apiStatus }: { apiStatus: "ok" | "degraded" | "down" }) {
  return (
    <div className="min-h-dvh bg-surface-muted text-ink-950">
      <TideReveal
        colors={["#f6f5fa", "#01e1b1", "#00bd9b", "#13073f"]}
        length={1.5}
        peek={0.18}
        amplitude={0.22}
        band={0.34}
        grain={0.22}
      >
        <div className="mx-auto flex h-full max-w-6xl flex-col justify-between px-4 py-4 sm:px-8 sm:py-6">
          <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface/95 px-4 py-2.5 shadow-xs backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <Image src="/axentra-logo.png" alt="Axentra" width={126} height={42} priority />
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-ink-950"
              >
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${
                    apiStatus === "ok" ? "bg-mint-500" : apiStatus === "degraded" ? "bg-amber-500" : "bg-red-600"
                  }`}
                />
                API: {apiStatus}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/sign-in"
                className="inline-flex h-9 items-center rounded-md border border-border bg-surface px-3.5 text-[13px] font-medium text-ink-950 transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
              >
                Sign in
              </Link>
              <Link
                href="/sign-up"
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-mint-500 px-3.5 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-mint-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
              >
                Get started
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </header>

          <main className="my-auto flex flex-col items-start">
            <div className="w-full max-w-2xl rounded-2xl border border-border bg-surface/95 p-6 shadow-md backdrop-blur-sm sm:p-8">
              <span className="inline-flex items-center gap-2 rounded-md border border-mint-700/25 bg-mint-500/12 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-mint-700 uppercase">
                Career readiness · Closed-loop telemetry
              </span>

              <h1 className="mt-4 font-display text-3xl leading-tight font-semibold tracking-tight text-ink-950 sm:text-5xl">
                Career operations, one loop.
              </h1>

              <p className="mt-3 text-[14px] leading-relaxed text-text-muted sm:text-[15px]">
                Track roles, tailor grounded resumes with zero invented skills, drill weak spots, run WebRTC voice interviews, and track daily habits in
                one workspace.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/sign-up"
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-mint-500 px-4 text-[14px] font-semibold text-ink-950 transition-colors hover:bg-mint-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
                >
                  Start workspace
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex h-10 items-center rounded-md bg-ink-950 px-4 text-[14px] font-medium text-white transition-colors hover:bg-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
                >
                  Open console
                </Link>
              </div>
            </div>
          </main>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/15 bg-ink-950/90 px-4 py-2.5 text-[12px] text-white backdrop-blur-sm">
            <span className="inline-flex items-center gap-1.5 text-white/85">
              <ArrowDown className="h-3.5 w-3.5 text-mint-400" aria-hidden="true" />
              Scroll to ride the readiness tide
            </span>
            <span className="font-medium tabular-nums text-mint-400">45% Interviews · 30% Prep · 25% Habits</span>
          </div>
        </div>
      </TideReveal>

      <section aria-labelledby="pillars-title" className="bg-ink-950 px-4 py-16 text-white sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-10">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-wider text-mint-400 uppercase">Inside the loop</p>
            <h2 id="pillars-title" className="mt-2 font-display text-2xl font-semibold text-white sm:text-3xl">
              Every action updates your readiness score
            </h2>
            <p className="mt-2 text-[14px] text-white/75">
              Instead of disconnected spreadsheets and notes, each completed session feeds EWMA skill mastery and your trailing 14-day readiness blend.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PILLARS.map(({ icon: Icon, title, detail }) => (
              <div key={title} className="rounded-xl border border-white/12 bg-ink-900/75 p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-mint-500 text-ink-950">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-[15px] font-semibold text-white">{title}</h3>
                </div>
                <p className="mt-3 text-[13px] leading-relaxed text-white/75">{detail}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-white/15 bg-ink-900/90 p-7">
            <div className="max-w-xl">
              <h3 className="font-display text-xl font-semibold text-white">Ready to replace spreadsheets with signal?</h3>
              <p className="mt-1.5 text-[13px] text-white/75">
                Create an account to launch Kanban pipelines, grounded PDF resumes, focused prep drills, and live voice interviews.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/sign-in"
                className="inline-flex h-10 items-center rounded-md border border-white/20 px-4 text-[13px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-mint-400"
              >
                Sign in
              </Link>
              <Link
                href="/sign-up"
                className="inline-flex h-10 items-center gap-2 rounded-md bg-mint-500 px-5 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-mint-400 focus-visible:outline-2 focus-visible:outline-mint-400"
              >
                Create free account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
