"use client";

import type { Profile } from "@axentra/contracts";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Briefcase, CalendarCheck, ChevronDown, LogOut, Mic, Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { MorphSearch, type MorphSearchHandle, type SearchItem } from "@/components/motion/morph-search";
import { useSkillMasteries } from "@/features/analytics/api";
import { useBoard } from "@/features/applications/api";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const PAGE_META: { match: string; title: string; section: string }[] = [
  { match: "/dashboard", title: "Performance & Readiness", section: "Overview" },
  { match: "/applications/board", title: "Kanban Board", section: "Pipeline" },
  { match: "/applications", title: "Applications", section: "Pipeline" },
  { match: "/resumes/tailor", title: "Tailor Diff Review", section: "Resumes" },
  { match: "/resumes/", title: "Master CV Editor", section: "Resumes" },
  { match: "/resumes", title: "Resume Studio", section: "Resumes" },
  { match: "/prep/", title: "Prep Drill Session", section: "Prep" },
  { match: "/prep", title: "Prep Drills", section: "Prep" },
  { match: "/interviews/", title: "Voice Interview Session", section: "Interviews" },
  { match: "/interviews", title: "Voice Mock Interviews", section: "Interviews" },
  { match: "/habits/matrix", title: "12-Week Matrix", section: "Habits" },
  { match: "/habits", title: "Today Habits", section: "Habits" },
  { match: "/settings", title: "Account & Preferences", section: "Settings" },
];

const QUICK_LINKS = [
  { href: "/applications", label: "Track application", icon: Briefcase },
  { href: "/prep", label: "Start prep drill", icon: BookOpen },
  { href: "/interviews", label: "Start voice interview", icon: Mic },
  { href: "/habits", label: "Log daily habit", icon: CalendarCheck },
];

const BASE_SEARCH_ITEMS: SearchItem[] = [
  { title: "Dashboard & readiness", subtitle: "Analytics · Career readiness score & AI spend", href: "/dashboard", keywords: "home overview score analytics" },
  { title: "Applications list", subtitle: "Pipeline · Manage & filter roles", href: "/applications", keywords: "jobs tracker jd" },
  { title: "Kanban board", subtitle: "Pipeline · Drag stages", href: "/applications/board", keywords: "board status" },
  { title: "Resume studio", subtitle: "Documents · Master CV & PDF", href: "/resumes", keywords: "cv pdf tailor import" },
  { title: "Prep drill launcher", subtitle: "Practice · Topic, generic & job-post", href: "/prep", keywords: "study quiz mcq" },
  { title: "Quick generic drill", subtitle: "Practice · Biased by weak spots", href: "/prep?mode=GENERIC", keywords: "weak spots mixed" },
  { title: "Voice mock interviews", subtitle: "Practice · WebRTC sessions & scorecards", href: "/interviews", keywords: "mic gemini" },
  { title: "Today habits", subtitle: "Daily system · Check-ins & streak", href: "/habits", keywords: "log checkin" },
  { title: "Habit 12-week matrix", subtitle: "Daily system · Heatmap & streaks", href: "/habits/matrix", keywords: "grid consistency" },
  { title: "Account & preferences", subtitle: "Settings · Timezone, cutoff & password", href: "/settings", keywords: "profile password" },
];

const initialsOf = (name?: string | null, email?: string | null) => {
  const source = (name || email || "AX").trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
};

export function TopBar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/profile/me") });
  const boardApps = useBoard();
  const skillMasteries = useSkillMasteries();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<MorphSearchHandle>(null);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && window.innerWidth >= 1024) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const searchItems = useMemo<SearchItem[]>(() => {
    const apps: SearchItem[] = (boardApps.data ?? []).slice(0, 20).map((a) => ({
      title: `${a.position} · ${a.companyName}`,
      subtitle: `Application · ${a.location}`,
      href: "/applications",
      keywords: `${a.companyName} ${a.position} ${a.status}`,
    }));
    const skills: SearchItem[] = (skillMasteries.data ?? []).slice(0, 12).map((s) => ({
      title: `Drill ${s.displayName}`,
      subtitle: `Weak spot · ${s.ewmaScore.toFixed(1)} / 100`,
      href: `/prep?mode=TOPIC_BASED&topic=${encodeURIComponent(s.displayName)}`,
      keywords: `${s.displayName} ${s.skillTagSlug} prep`,
    }));
    return [...BASE_SEARCH_ITEMS, ...apps, ...skills];
  }, [boardApps.data, skillMasteries.data]);

  const current = PAGE_META.find((m) => pathname === m.match || pathname.startsWith(m.match)) ?? {
    title: "Workspace",
    section: "Axentra",
  };
  const displayName = profile.data?.fullName || user?.email?.split("@")[0] || "Candidate";
  const subtitle = profile.data?.headline || user?.email || "";
  const initials = initialsOf(profile.data?.fullName, user?.email);

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface/95 px-4 backdrop-blur md:px-8">
      <div className="min-w-0">
        <p className="truncate font-display text-[14px] font-semibold leading-tight text-ink-950">{current.title}</p>
        <p className="truncate text-[11px] text-text-muted">
          Workspace / <span className="text-ink-950">{current.section}</span>
        </p>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="relative hidden h-10 w-80 lg:block">
          <MorphSearch
            ref={searchRef}
            items={searchItems}
            placeholder="Search pages, roles, skills…"
            clearOnSelect
            onSelect={(item) => {
              if (item.href) router.push(item.href);
            }}
            className="absolute top-0 right-0 left-0 z-30 w-full"
          />
        </div>

        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Open quick jump search"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-text-muted hover:bg-surface-muted hover:text-ink-950 lg:hidden"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-ink-950 px-3 text-[12px] font-medium text-white transition-colors hover:bg-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Quick create actions"
              className="absolute right-0 mt-1.5 w-52 rounded-lg border border-border bg-surface p-1 shadow-lg"
            >
              {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  role="menuitem"
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[12px] font-medium text-ink-950 hover:bg-surface-muted"
                >
                  <Icon className="h-3.5 w-3.5 text-mint-700" aria-hidden="true" />
                  {label}
                </Link>
              ))}
            </div>
          )}
        </div>

        <Link
          href="/settings"
          className="hidden items-center gap-2 rounded-md border border-border bg-surface px-2 py-1 transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ink-950 sm:flex"
          title="Account settings"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-mint-500 font-display text-[11px] font-bold text-ink-950">
            {initials}
          </span>
          <span className="hidden max-w-36 flex-col text-left leading-tight xl:flex">
            <span className="truncate text-[12px] font-medium text-ink-950">{displayName}</span>
            <span className="truncate text-[10px] text-text-muted">{subtitle}</span>
          </span>
        </Link>

        <button
          type="button"
          onClick={signOut}
          aria-label="Sign out"
          title="Sign out"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-text-muted transition-colors hover:bg-surface-muted hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-ink-950"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
