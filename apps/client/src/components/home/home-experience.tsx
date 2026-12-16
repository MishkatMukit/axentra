"use client";

import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  CalendarCheck,
  FileText,
  LineChart,
  Mic,
  RotateCcw,
  TrendingUp,
  X,
} from "lucide-react";
import LocomotiveScroll from "locomotive-scroll";
import "locomotive-scroll/dist/locomotive-scroll.css";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TideReveal } from "@/components/motion/tide-reveal";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Blend weights mirror `features/analytics/format.ts`: interviews 45 / prep 30 / habits 25. */
const BLEND = [
  {
    label: "Mock interviews",
    weight: 45,
    value: 78.2,
    dot: "bg-mint-400",
    detail: "Live voice sessions scored across five dimensions.",
  },
  { label: "Prep drills", weight: 30, value: 67.5, dot: "bg-white/70", detail: "Graded questions weighted toward weak skill tags." },
  { label: "Career habits", weight: 25, value: 68.0, dot: "bg-white/30", detail: "Timezone-aware daily check-ins rolled up over 14 days." },
] as const;

/** Sample 14-day readiness history ending at 72.4. */
const TREND = [58.2, 59.4, 60.1, 59.6, 61.8, 63.4, 62.9, 65.1, 66.4, 67.2, 69.0, 70.1, 71.3, 72.4];

/** Maps the sample series onto a 240x44 viewBox. */
function trendPath(values: number[], width = 240, height = 44) {
  const min = Math.min(...values) - 2;
  const max = Math.max(...values) + 2;
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - ((v - min) / (max - min)) * height;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

const TREND_LINE = trendPath(TREND);

const NAV = [
  { label: "The loop", href: "#loop" },
  { label: "Method", href: "#method" },
  { label: "Scoring", href: "#blend" },
] as const;

const CYCLE = [
  { step: "Track", detail: "Atomic stage history on every role." },
  { step: "Tailor", detail: "Bullets rewritten from your master profile." },
  { step: "Drill", detail: "Prep weighted to your weakest tags." },
  { step: "Interview", detail: "Voice mock scored on five dimensions." },
  { step: "Check in", detail: "Daily habits in your own timezone." },
] as const;

const PILLARS = [
  {
    index: "01",
    icon: Briefcase,
    title: "Pipeline & Kanban",
    tag: "Funnel telemetry",
    href: "/applications",
    detail: "Track every application with atomic stage history and funnel conversion telemetry.",
  },
  {
    index: "02",
    icon: FileText,
    title: "Grounded CV Studio",
    tag: "PDF export",
    href: "/resumes",
    detail: "Tailor master bullets against parsed JDs without ever inventing missing skills.",
  },
  {
    index: "03",
    icon: BookOpen,
    title: "Three-Mode Prep",
    tag: "EWMA weighted",
    href: "/prep",
    detail: "Topic study briefs, generic drills weighted by weak spots, and job-post questions.",
  },
  {
    index: "04",
    icon: Mic,
    title: "Voice Mock Interviews",
    tag: "WebRTC",
    href: "/interviews",
    detail: "Live WebRTC audio conversations that resume across reloads and score 5 dimensions.",
  },
  {
    index: "05",
    icon: CalendarCheck,
    title: "Habits & Readiness",
    tag: "14-day blend",
    href: "/habits",
    detail: "Timezone-aware check-ins that roll into your 14-day Career Readiness score.",
  },
  {
    index: "06",
    icon: LineChart,
    title: "EWMA Weak-Spot Loop",
    tag: "Skill mastery",
    href: "/dashboard",
    detail: "Every graded drill and interview updates skill mastery and next practice targets.",
  },
] as const;

const SIGNALS = [
  "JD parsed · 12 requirements extracted",
  "Bullet rewritten · source-linked",
  "Drill graded · EWMA updated",
  "Voice interview scored · 5 dimensions",
  "Habit checked in · streak +1",
  "Stage moved · Screen → Onsite",
] as const;

/**
 * Locomotive Scroll (v5, Lenis-backed) smooths wheel scrolling on the landing
 * page only. It keeps native scrolling underneath, so the sticky TideReveal
 * stage and Motion's `useScroll` keep tracking the real scroll position.
 */
function useHomeSmoothScroll() {
  useEffect(() => {
    let scroll: LocomotiveScroll | null = null;
    let cancelled = false;

    // Defer one frame: the LocomotiveScroll constructor schedules its own rAF, so
    // this avoids leaving a half-initialised instance behind when React StrictMode
    // mounts, unmounts and remounts effects in development.
    const raf = requestAnimationFrame(() => {
      if (cancelled) return;
      // Reduced motion means plain native scrolling — no wheel interception at all.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      scroll = new LocomotiveScroll({
        lenisOptions: {
          lerp: 0.09,
          wheelMultiplier: 1,
          duration: 1.1,
          smoothWheel: true,
          respectReducedMotion: true,
        },
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      scroll?.destroy();
    };
  }, []);
}

export function HomeExperience() {
  useHomeSmoothScroll();

  return (
    <div className="min-h-dvh bg-surface text-ink-950">
      <main>
        <TideReveal
          colors={["#f6f5fa", "#01e1b1", "#00bd9b", "#13073f"]}
          length={1.5}
          peek={0.18}
          amplitude={0.22}
          band={0.34}
          grain={0.22}
        >
          <div className="flex h-full flex-col">
            <Masthead />

            <div className="flex min-h-0 flex-1 items-center px-4 py-5 sm:px-8">
              <div className="mx-auto w-full max-w-6xl">
                <div className="overflow-hidden rounded-md border border-border bg-surface shadow-sm">
                  <div className="grid lg:grid-cols-[1.1fr_0.9fr]">
                    <div className="p-6 sm:p-8">
                      <span className="inline-flex items-center gap-2 rounded-md border border-mint-700/25 bg-mint-500/12 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-mint-700 uppercase">
                        Career readiness · Closed-loop telemetry
                      </span>

                      <h1 className="mt-4 font-display text-[34px] leading-[1.05] font-semibold tracking-[-0.03em] text-ink-950 sm:text-[46px] lg:text-[52px]">
                        Career operations,
                        <span className="block text-mint-700">one loop.</span>
                      </h1>

                      <p className="mt-4 max-w-xl text-[14px] leading-relaxed text-text-muted sm:text-[15px]">
                        Track roles, tailor grounded resumes with zero invented skills, drill weak spots, run WebRTC voice interviews, and keep daily
                        habits in one workspace — with every action feeding a single readiness score.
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

                      <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-4 text-[12px] text-text-muted">
                        <li>
                          <span className="font-semibold tabular-nums text-ink-950">0</span> invented skills
                        </li>
                        <li className="inline-flex items-center gap-2">
                          <span className="size-1 rounded-full bg-mint-500" aria-hidden="true" />5-dimension interview scoring
                        </li>
                        <li className="inline-flex items-center gap-2">
                          <span className="size-1 rounded-full bg-mint-500" aria-hidden="true" />
                          14-day trailing blend
                        </li>
                      </ul>

                      {/* Below lg the dark console is hidden, so the blend lives here. */}
                      <div className="mt-5 rounded-md border border-border bg-surface-muted/60 p-3.5 lg:hidden">
                        <div className="flex items-center justify-between text-[11px] text-text-muted">
                          <span className="font-medium text-ink-950">Readiness · 14-day</span>
                          <span className="font-semibold tabular-nums text-ink-950">
                            72.4 <span className="font-normal text-text-muted">/ 100</span>
                          </span>
                        </div>
                        <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-border">
                          <span className="bg-mint-500" style={{ width: "45%" }} aria-hidden="true" />
                          <span className="bg-ink-950" style={{ width: "30%" }} aria-hidden="true" />
                          <span className="bg-mint-400" style={{ width: "25%" }} aria-hidden="true" />
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-text-muted">
                          {BLEND.map((item) => (
                            <span key={item.label} className="tabular-nums">
                              {item.label} {item.weight}%
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <ReadinessConsole />
                  </div>
                </div>
              </div>
            </div>

            <SignalTicker />
          </div>
        </TideReveal>

        <CycleRail />
        <LoopIndex />
        <GroundingSpecimen />
        <BlendSection />
        <ClosingBand />
      </main>
      <SiteFooter />
    </div>
  );
}

function Masthead() {
  return (
    <header className="shrink-0 border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-8">
        <Link href="/" className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink-950">
          <Image src="/axentra-logo.png" alt="Axentra" width={114} height={38} priority />
        </Link>

        <nav aria-label="Sections" className="hidden items-center gap-6 md:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              data-scroll-to
              data-scroll-to-duration="1.1"
              className="text-[12px] font-medium text-text-muted transition-colors hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
            >
              {item.label}
            </a>
          ))}
        </nav>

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
      </div>
    </header>
  );
}

/** Dark console panel in the hero: a live specimen of the readiness instrument. */
function ReadinessConsole() {
  return (
    <div className="hidden flex-col justify-between gap-5 bg-ink-950 p-6 text-white lg:flex lg:p-7">
      <div>
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-mint-400 uppercase">Readiness · 14-day</p>
          <span className="inline-flex items-center gap-1.5 text-[10px] text-white/45">
            <span className="size-1.5 rounded-full bg-mint-400" aria-hidden="true" />
            Live
          </span>
        </div>

        <div className="mt-3 flex items-end gap-2">
          <span className="font-display text-[40px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
            <Count value={72.4} />
          </span>
          <span className="pb-1 text-[12px] text-white/45">/ 100</span>
          <span className="mb-1 ml-auto inline-flex items-center gap-1 rounded-sm bg-mint-500/15 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-mint-400">
            <TrendingUp className="size-3" aria-hidden="true" />
            +6.2
          </span>
        </div>

        <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-white/10">
          {BLEND.map((item) => (
            <span key={item.label} className={item.dot} style={{ width: `${item.weight}%` }} aria-hidden="true" />
          ))}
        </div>
      </div>

      <ul className="flex flex-col gap-2.5">
        {BLEND.map((item) => (
          <li key={item.label} className="flex items-center gap-2 text-[12px]">
            <span className={`size-1.5 shrink-0 rounded-full ${item.dot}`} aria-hidden="true" />
            <span className="text-white/75">{item.label}</span>
            <span className="ml-auto tabular-nums text-white/35">{item.weight}%</span>
            <span className="w-9 text-right font-medium tabular-nums text-white">{item.value.toFixed(1)}</span>
          </li>
        ))}
      </ul>

      <div>
        <svg viewBox="0 0 240 44" className="h-11 w-full" role="img" aria-label="Readiness trend rising from 58.2 to 72.4 over 14 days">
          <defs>
            <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#01e1b1" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#01e1b1" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${TREND_LINE} L240,44 L0,44 Z`} fill="url(#trend-fill)" />
          <motion.path
            d={TREND_LINE}
            fill="none"
            stroke="#01e1b1"
            strokeWidth="1.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.3, delay: 0.35, ease: EASE }}
          />
        </svg>
        <p className="mt-1 text-[10px] text-white/35">Last 14 days · daily snapshot</p>
      </div>
    </div>
  );
}

/** Counts a number up on mount; static when prefers-reduced-motion is set. */
function Count({ value, decimals = 1 }: { value: number; decimals?: number }) {
  const still = !!useReducedMotion();
  const motionValue = useMotionValue(0);
  // Starts at zero on the server too, so hydration never mismatches.
  const [text, setText] = useState(() => (0).toFixed(decimals));

  useMotionValueEvent(motionValue, "change", (v) => setText(v.toFixed(decimals)));

  useEffect(() => {
    if (still) {
      motionValue.set(value);
      return;
    }
    const controls = animate(motionValue, value, { duration: 1.1, delay: 0.25, ease: EASE });
    return () => controls.stop();
  }, [motionValue, value, still]);

  return <span className="tabular-nums">{text}</span>;
}

function SignalTicker() {
  return (
    <div className="shrink-0 border-t border-white/10 bg-ink-950">
      <p className="sr-only">
        Signals: JD parsed, bullet rewritten, drill graded, voice interview scored, habit checked in, stage moved.
      </p>
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2.5 sm:px-8">
        <p className="flex shrink-0 items-center gap-1.5 text-[11px] text-white/70">
          <ArrowDown className="size-3.5 text-mint-400" aria-hidden="true" />
          Scroll to ride the readiness tide
        </p>

        <div
          className="relative hidden min-w-0 flex-1 overflow-hidden sm:block"
          aria-hidden="true"
          style={{
            maskImage: "linear-gradient(to right, transparent, black 6%, black 94%, transparent)",
            WebkitMaskImage: "linear-gradient(to right, transparent, black 6%, black 94%, transparent)",
          }}
        >
          <div className="flex w-max animate-[ticker-drift_52s_linear_infinite] motion-reduce:animate-none">
            {[0, 1].map((copy) => (
              <ul key={copy} className="flex shrink-0 items-center gap-6 pr-6">
                {SIGNALS.map((signal) => (
                  <li key={signal} className="flex items-center gap-2 whitespace-nowrap text-[11px] text-white/50">
                    <span className="size-1 rounded-full bg-mint-400/80" />
                    {signal}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>

        <span className="ml-auto shrink-0 text-[11px] font-medium tabular-nums text-mint-400 sm:ml-0">45 · 30 · 25</span>
      </div>
    </div>
  );
}

function CycleRail() {
  return (
    <section aria-labelledby="cycle-title" className="border-b border-border bg-surface px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="cycle-title" className="text-[11px] font-semibold tracking-[0.16em] text-mint-700 uppercase">
          The loop
        </h2>
        <ol className="mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 lg:grid-cols-5">
          {CYCLE.map((item, i) => (
            <li key={item.step} className="bg-surface p-4">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-[11px] tabular-nums text-mint-700">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="font-display text-[13px] font-semibold text-ink-950">{item.step}</h3>
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-text-muted">{item.detail}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 flex items-center gap-2 text-[12px] text-text-muted">
          <RotateCcw className="size-3.5 text-mint-700" aria-hidden="true" />
          Every step re-enters the same blend — nothing is a dead end.
        </p>
      </div>
    </section>
  );
}

function LoopIndex() {
  return (
    <section id="loop" aria-labelledby="pillars-title" className="scroll-mt-4 bg-ink-950 px-4 py-16 text-white sm:px-8 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-mint-400 uppercase">Inside the loop</p>
            <h2 id="pillars-title" className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Every action updates your readiness score
            </h2>
          </div>
          <p className="max-w-sm text-[13px] leading-relaxed text-white/60">
            Instead of disconnected spreadsheets and notes, each completed session feeds EWMA skill mastery and your trailing 14-day readiness blend.
          </p>
        </div>

        <ol className="mt-10 list-none border-b border-white/10">
          {PILLARS.map((pillar, i) => {
            const Icon = pillar.icon;
            return (
              <motion.li
                key={pillar.title}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.45, delay: i * 0.05, ease: EASE }}
              >
                <Link
                  href={pillar.href}
                  className="group grid grid-cols-[2.25rem_1fr_auto] items-start gap-x-3 border-t border-white/10 py-5 transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-400 sm:gap-x-5"
                >
                  <span className="pt-0.5 font-display text-[12px] tabular-nums text-mint-400">{pillar.index}</span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <Icon className="size-4 shrink-0 text-mint-400" aria-hidden="true" />
                      <h3 className="font-display text-[15px] font-semibold text-white sm:text-base">{pillar.title}</h3>
                      <span className="text-[11px] text-white/40">{pillar.tag}</span>
                    </div>
                    <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-white/65">{pillar.detail}</p>
                  </div>

                  <ArrowUpRight
                    className="mt-1 size-4 shrink-0 text-white/30 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-mint-400"
                    aria-hidden="true"
                  />
                </Link>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function GroundingSpecimen() {
  return (
    <section id="method" aria-labelledby="method-title" className="scroll-mt-4 bg-surface-muted px-4 py-16 sm:px-8 sm:py-20">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-mint-700 uppercase">Grounded by construction</p>
          <h2 id="method-title" className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
            It rewrites your bullets.
            <span className="block text-text-muted">It does not invent them.</span>
          </h2>
          <p className="mt-4 max-w-lg text-[14px] leading-relaxed text-text-muted">
            Every tailored line traces back to a bullet in your master profile. When a job description asks for something you have not done, Axentra
            leaves it out and tells you what is missing.
          </p>

          <ul className="mt-6 flex flex-col gap-3">
            {[
              "Traceable output — each rewritten bullet keeps a link to its source line.",
              "JD keyword coverage — see which requirements are covered and which are not.",
              "No silent upgrades — a missing skill is reported, never fabricated.",
            ].map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-ink-950">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-mint-500" aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="overflow-hidden rounded-md border border-border bg-surface shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <p className="text-[11px] font-semibold tracking-wide text-ink-950 uppercase">Tailored bullet</p>
            <p className="text-[11px] text-text-muted">Senior Backend Engineer</p>
          </div>

          <div className="flex flex-col gap-4 p-5">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.14em] text-text-muted uppercase">Source</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-950">Built internal tooling for the payments team.</p>
            </div>

            <div className="border-l-2 border-mint-500 pl-4">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-mint-700 uppercase">Tailored</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-950">
                Built internal tooling for the payments team,{" "}
                <span className="underline decoration-mint-500 decoration-2 underline-offset-4">cutting reconciliation time 40%</span>.
              </p>
            </div>

            <div className="flex items-start gap-2 rounded-md border border-status-danger/25 bg-status-danger/5 px-3 py-2">
              <X className="mt-0.5 size-3.5 shrink-0 text-status-danger" aria-hidden="true" />
              <p className="text-[12px] leading-relaxed text-status-danger">
                <span className="font-medium line-through">Kubernetes at scale</span> — not in your master profile, so it was left out.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-muted/60 px-5 py-3 text-[11px]">
            <span className="tabular-nums text-text-muted">
              <span className="font-semibold text-ink-950">0</span> invented skills
            </span>
            <span className="tabular-nums text-text-muted">
              <span className="font-semibold text-ink-950">9</span> of 12 JD requirements covered
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function BlendSection() {
  return (
    <section id="blend" aria-labelledby="blend-title" className="scroll-mt-4 bg-surface px-4 py-16 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-mint-700 uppercase">Scoring</p>
            <h2 id="blend-title" className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
              One number, three weighted signals
            </h2>
          </div>
          <p className="max-w-sm text-[13px] leading-relaxed text-text-muted">
            Your 14-day readiness score blends mock interviews, prep drills, and daily habit check-ins. Cold-start scoring re-normalizes the weights
            across whichever signals are active.
          </p>
        </div>

        <ul className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-3">
          {BLEND.map((item) => (
            <li key={item.label} className="bg-surface p-5">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-[32px] leading-none font-semibold tracking-[-0.03em] tabular-nums text-ink-950">
                  {item.weight}
                </span>
                <span className="text-[13px] font-medium text-text-muted">%</span>
              </div>
              <h3 className="mt-2 font-display text-[14px] font-semibold text-ink-950">{item.label}</h3>
              <p className="mt-1 text-[12px] leading-relaxed text-text-muted">{item.detail}</p>
            </li>
          ))}
        </ul>

        <p className="mt-3 text-[12px] leading-relaxed text-text-muted">
          Drop one signal and the remaining weights re-normalize — interviews plus prep alone become 60 / 40.
        </p>
      </div>
    </section>
  );
}

function ClosingBand() {
  return (
    <section id="start" aria-labelledby="start-title" className="scroll-mt-4 bg-ink-950 px-4 py-16 text-white sm:px-8 sm:py-20">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 rounded-md border border-white/12 bg-ink-900/70 p-7 sm:flex-row sm:items-center sm:justify-between sm:p-10">
        <div className="max-w-xl">
          <h2 id="start-title" className="font-display text-2xl font-semibold tracking-tight text-white sm:text-[28px]">
            Ready to replace spreadsheets with signal?
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-white/65">
            Create an account to launch Kanban pipelines, grounded PDF resumes, focused prep drills, and live voice interviews.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/sign-in"
            className="inline-flex h-10 items-center rounded-md border border-white/20 px-4 text-[13px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-400"
          >
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-mint-500 px-5 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-mint-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-400"
          >
            Create free account
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface px-4 py-10 sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-xs">
            <Image src="/axentra-logo.png" alt="Axentra" width={96} height={32} />
            <p className="mt-2 text-[12px] leading-relaxed text-text-muted">
              Career operations, one loop: track, tailor, drill, interview, check in.
            </p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2 text-[12px] sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <p className="text-[11px] font-semibold tracking-wide text-ink-950 uppercase">Product</p>
              <Link href="/applications" className="text-text-muted transition-colors hover:text-ink-950">
                Applications
              </Link>
              <Link href="/resumes" className="text-text-muted transition-colors hover:text-ink-950">
                Resumes
              </Link>
              <Link href="/prep" className="text-text-muted transition-colors hover:text-ink-950">
                Prep drills
              </Link>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-[11px] font-semibold tracking-wide text-ink-950 uppercase">Daily</p>
              <Link href="/interviews" className="text-text-muted transition-colors hover:text-ink-950">
                Interviews
              </Link>
              <Link href="/habits" className="text-text-muted transition-colors hover:text-ink-950">
                Habits
              </Link>
              <Link href="/dashboard" className="text-text-muted transition-colors hover:text-ink-950">
                Dashboard
              </Link>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-[11px] font-semibold tracking-wide text-ink-950 uppercase">Account</p>
              <Link href="/sign-in" className="text-text-muted transition-colors hover:text-ink-950">
                Sign in
              </Link>
              <Link href="/sign-up" className="text-text-muted transition-colors hover:text-ink-950">
                Create account
              </Link>
            </div>
          </nav>
        </div>

        <div className="flex flex-col gap-1 border-t border-border pt-4 text-[11px] text-text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 Axentra</span>
          <span className="tabular-nums">45% Interviews · 30% Prep · 25% Habits</span>
        </div>
      </div>
    </footer>
  );
}
