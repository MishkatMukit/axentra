"use client";

import {
  BookOpen,
  Briefcase,
  CalendarCheck,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  FileText,
  Grid3x3,
  LayoutDashboard,
  type LucideIcon,
  Menu,
  Mic,
  Search,
  Settings,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useApplications } from "@/features/applications/api";
import { useToday } from "@/features/habits/api";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  badgeKey?: "apps" | "habits";
};

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "General",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true }],
  },
  {
    title: "Pipeline & Prep",
    items: [
      { href: "/applications", label: "Applications", icon: Briefcase, exact: true, badgeKey: "apps" },
      { href: "/applications/board", label: "Kanban Board", icon: Columns3 },
      { href: "/resumes", label: "Resumes", icon: FileText },
      { href: "/prep", label: "Prep Drills", icon: BookOpen },
      { href: "/interviews", label: "Interviews", icon: Mic },
    ],
  },
  {
    title: "Daily System",
    items: [
      { href: "/habits", label: "Today Habits", icon: CalendarCheck, exact: true, badgeKey: "habits" },
      { href: "/habits/matrix", label: "Habit Matrix", icon: Grid3x3 },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function SidebarNav({ onOpenPalette }: { onOpenPalette?: () => void }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const apps = useApplications({ page: 1, limit: 1 });
  const todayHabits = useToday();

  const appsCount = apps.data?.meta.total;
  const scheduledToday = todayHabits.data?.habits.filter((h) => h.scheduledToday) ?? [];
  const completedToday = scheduledToday.filter((h) => h.rollup?.status === "COMPLETED").length;

  const badgeFor = (key?: "apps" | "habits") => {
    if (key === "apps" && typeof appsCount === "number" && appsCount > 0) {
      return { text: String(appsCount), cls: "bg-surface-muted text-ink-950 border border-border" };
    }
    if (key === "habits" && scheduledToday.length > 0) {
      const doneAll = completedToday === scheduledToday.length;
      return {
        text: `${completedToday}/${scheduledToday.length}`,
        cls: doneAll ? "bg-mint-500/15 text-mint-700 border border-mint-500/30" : "bg-surface-muted text-text-muted border border-border",
      };
    }
    return null;
  };

  const renderLink = (item: NavItem) => {
    const active = item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
    const Icon = item.icon;
    const badge = badgeFor(item.badgeKey);

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        onClick={() => setMobileOpen(false)}
        title={collapsed ? item.label : undefined}
        className={`flex items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ink-950 ${
          active
            ? "border border-mint-500/35 bg-mint-500/12 text-ink-950"
            : "border border-transparent text-text-muted hover:bg-surface-muted hover:text-ink-950"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon aria-hidden="true" className={`size-4 shrink-0 ${active ? "text-mint-700" : ""}`} strokeWidth={1.75} />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </span>
        {!collapsed && badge && (
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none ${badge.cls}`}>
            {badge.text}
          </span>
        )}
      </Link>
    );
  };

  return (
    <aside
      className={`flex shrink-0 flex-col border-b border-border bg-surface text-text transition-[width] duration-200 md:sticky md:top-0 md:h-dvh md:border-r md:border-b-0 ${
        collapsed ? "md:w-[72px]" : "md:w-60"
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-3">
        <Link href="/dashboard" className="flex items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-ink-950">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-ink-950 p-1">
            <Image src="/icon.png" alt="Axentra" width={22} height={22} />
          </span>
          {!collapsed && (
            <span className="flex flex-col leading-tight">
              <span className="font-display text-[13px] font-bold tracking-wide text-ink-950">AXENTRA</span>
              <span className="text-[10px] font-medium tracking-wider text-text-muted">CAREER CONSOLE</span>
            </span>
          )}
        </Link>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-7 w-7 items-center justify-center rounded border border-border bg-surface text-text-muted hover:bg-surface-muted hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-ink-950 md:inline-flex"
          >
            {collapsed ? <ChevronsRight className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronsLeft className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-text-muted hover:bg-surface-muted hover:text-ink-950 md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {!collapsed && onOpenPalette && (
        <div className="hidden px-3 pt-3 md:block">
          <button
            type="button"
            onClick={onOpenPalette}
            className="flex w-full items-center justify-between gap-2 rounded-md border border-border bg-surface-muted/60 px-2.5 py-1.5 text-[12px] text-text-muted transition-colors hover:bg-surface-muted hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-ink-950"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Search or jump to…</span>
            </span>
            <kbd className="shrink-0 rounded border border-border bg-surface px-1 py-0.5 font-sans text-[10px]">Ctrl K</kbd>
          </button>
        </div>
      )}

      <nav aria-label="Main" className={`${mobileOpen ? "flex" : "hidden"} flex-1 flex-col gap-4 overflow-y-auto px-3 py-3 md:flex`}>
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-text-muted uppercase">{group.title}</p>
            )}
            {group.items.map(renderLink)}
          </div>
        ))}
      </nav>
    </aside>
  );
}
