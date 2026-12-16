"use client";

import type { Profile } from "@axentra/contracts";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Briefcase, CalendarCheck, ChevronDown, LogOut, Mic, Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Menu, MenuLinkItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import { MorphSearch, type MorphSearchHandle, type SearchItem } from "@/components/motion/morph-search";
import { useSkillMasteries } from "@/features/analytics/api";
import { useBoard } from "@/features/applications/api";
import { useToday } from "@/features/habits/api";
import { useResumes } from "@/features/resumes/api";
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
  { match: "/habits", title: "Daily Habits", section: "Habits" },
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
  { title: "Daily habits", subtitle: "Daily system · Check-ins, streaks & 12-week matrix", href: "/habits", keywords: "log checkin grid consistency heatmap" },
  { title: "Account & preferences", subtitle: "Settings · Timezone, cutoff & password", href: "/settings", keywords: "profile password" },
];

const initialsOf = (name?: string | null, email?: string | null) => {
  const parts = (name || email || "AX").trim().split(/[\s@._-]+/).filter(Boolean);
  return (parts.length >= 2 ? `${parts[0]![0]}${parts[1]![0]}` : (parts[0] ?? "AX").slice(0, 2)).toUpperCase();
};

export function TopBar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/profile/me") });
  const boardApps = useBoard();
  const skillMasteries = useSkillMasteries();
  const resumes = useResumes();
  const todayHabits = useToday();

  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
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

  const searchItems = useMemo<SearchItem[]>(() => {
    const apps: SearchItem[] = (boardApps.data ?? []).slice(0, 20).map((a) => ({
      title: `${a.position} · ${a.companyName}`,
      subtitle: `Application · ${a.location}`,
      href: "/applications",
      keywords: `${a.companyName} ${a.position} ${a.status}`,
    }));
    const docs: SearchItem[] = (resumes.data ?? []).slice(0, 12).map((doc) => ({
      title: doc.title,
      subtitle: "Resume · Master CV",
      href: `/resumes/${doc.id}`,
      keywords: `${doc.title} resume cv`,
    }));
    const habits: SearchItem[] = (todayHabits.data?.habits ?? []).slice(0, 12).map(({ habit }) => ({
      title: habit.name,
      subtitle: "Daily habit · Today",
      href: "/habits",
      keywords: `${habit.name} ${habit.category} habit`,
    }));
    const skills: SearchItem[] = (skillMasteries.data ?? []).slice(0, 12).map((s) => ({
      title: `Drill ${s.displayName}`,
      subtitle: `Weak spot · ${s.ewmaScore.toFixed(1)} / 100`,
      href: `/prep?mode=TOPIC_BASED&topic=${encodeURIComponent(s.displayName)}`,
      keywords: `${s.displayName} ${s.skillTagSlug} prep`,
    }));
    return [...BASE_SEARCH_ITEMS, ...apps, ...docs, ...habits, ...skills];
  }, [boardApps.data, resumes.data, todayHabits.data, skillMasteries.data]);

  const current = PAGE_META.find((m) => pathname === m.match || pathname.startsWith(m.match)) ?? {
    title: "Workspace",
    section: "Axentra",
  };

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
            placeholder="Quick search across Axentra"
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

        <Menu>
          <MenuTrigger className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-ink-950 px-3 text-[12px] font-medium text-white transition-colors hover:bg-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
          </MenuTrigger>
          <MenuPopup align="end" className="w-52" aria-label="Quick create actions">
            {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
              <MenuLinkItem key={href} render={<Link href={href} />} closeOnClick>
                <Icon className="h-3.5 w-3.5 text-mint-700" aria-hidden="true" />
                <span>{label}</span>
              </MenuLinkItem>
            ))}
          </MenuPopup>
        </Menu>

        <Link
          href="/settings"
          aria-label="Account settings"
          title={profile.data?.fullName || user?.email || "Account settings"}
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-mint-500 font-display text-[11px] font-bold text-ink-950 transition-colors hover:bg-mint-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
        >
          {initialsOf(profile.data?.fullName, user?.email)}
        </Link>

        <button
          type="button"
          onClick={() => setConfirmingSignOut(true)}
          aria-label="Sign out"
          title="Sign out"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-text-muted transition-colors hover:bg-surface-muted hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-ink-950"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      <Dialog open={confirmingSignOut} onClose={() => setConfirmingSignOut(false)} title="Sign out?">
        <p className="text-[15px] text-text-muted">You will need to sign in again to get back to your workspace.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmingSignOut(false)}>
            Stay signed in
          </Button>
          <Button onClick={() => void signOut()}>Sign out</Button>
        </div>
      </Dialog>
    </header>
  );
}
