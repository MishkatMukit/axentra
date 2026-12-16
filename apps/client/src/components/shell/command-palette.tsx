"use client";

import {
  BookOpen,
  Briefcase,
  CalendarCheck,
  Columns3,
  FileText,
  Grid3x3,
  LayoutDashboard,
  Mic,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "@/components/ui/dialog";

type CommandItem = {
  id: string;
  label: string;
  hint: string;
  href: string;
  keywords: string;
  icon: typeof LayoutDashboard;
};

const COMMANDS: CommandItem[] = [
  { id: "dash", label: "Dashboard & readiness", hint: "Analytics", href: "/dashboard", keywords: "home overview score analytics spend", icon: LayoutDashboard },
  { id: "apps", label: "Applications list", hint: "Pipeline", href: "/applications", keywords: "jobs tracker jd apply", icon: Briefcase },
  { id: "board", label: "Kanban board", hint: "Pipeline", href: "/applications/board", keywords: "kanban drag status stage", icon: Columns3 },
  { id: "resumes", label: "Resume studio", hint: "Documents", href: "/resumes", keywords: "cv pdf tailor diff", icon: FileText },
  { id: "prep", label: "Prep drill launcher", hint: "Practice", href: "/prep", keywords: "topic study quiz mcq", icon: BookOpen },
  { id: "prep-generic", label: "Quick generic drill", hint: "Action", href: "/prep?mode=GENERIC", keywords: "weak spots mixed practice", icon: Sparkles },
  { id: "interviews", label: "Voice mock interviews", hint: "Practice", href: "/interviews", keywords: "webrtc microphone gemini scorecard", icon: Mic },
  { id: "habits", label: "Today habits check-in", hint: "Habits", href: "/habits", keywords: "daily log streak checkin", icon: CalendarCheck },
  { id: "matrix", label: "Habit 12-week matrix", hint: "Habits", href: "/habits/matrix", keywords: "heatmap consistency grid", icon: Grid3x3 },
  { id: "settings", label: "Profile & timezone settings", hint: "Account", href: "/settings", keywords: "password timezone cutoff", icon: Settings },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) queueMicrotask(() => inputRef.current?.focus());
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS;
    return COMMANDS.filter((c) => `${c.label} ${c.hint} ${c.keywords}`.toLowerCase().includes(q));
  }, [query]);

  const handleClose = () => {
    setQuery("");
    onClose();
  };

  const go = (href: string) => {
    setQuery("");
    onClose();
    router.push(href);
  };

  return (
    <Dialog open={open} onClose={handleClose} title="Quick jump">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 rounded-md border border-border bg-surface-muted/60 px-3 py-2 focus-within:border-ink-950">
          <Search className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filtered[0]) {
                e.preventDefault();
                go(filtered[0].href);
              }
            }}
            placeholder="Jump to page or action…"
            aria-label="Search pages and actions"
            className="w-full bg-transparent text-[13px] text-text placeholder:text-text-muted focus:outline-none"
          />
        </div>

        <ul className="max-h-72 overflow-y-auto">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-[13px] text-text-muted">No matching views found.</li>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => go(item.href)}
                    className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-[13px] transition-colors hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ink-950"
                  >
                    <span className="flex items-center gap-2.5 font-medium text-ink-950">
                      <Icon className="h-4 w-4 text-mint-700" aria-hidden="true" strokeWidth={1.75} />
                      {item.label}
                    </span>
                    <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] text-text-muted">{item.hint}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </Dialog>
  );
}
