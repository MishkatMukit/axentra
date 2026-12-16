"use client";

import { BookOpen, Briefcase, CalendarCheck, FileText, LayoutDashboard, LogOut, type LucideIcon, Mic, Settings } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";

// Each module adds its page here when it lands
const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/applications", label: "Applications", icon: Briefcase },
  { href: "/resumes", label: "Resumes", icon: FileText },
  { href: "/prep", label: "Prep", icon: BookOpen },
  { href: "/interviews", label: "Interviews", icon: Mic },
  { href: "/habits", label: "Habits", icon: CalendarCheck },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function SidebarNav() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();

  return (
    <aside className="flex shrink-0 flex-col bg-ink-950 text-white md:h-dvh md:w-56 md:sticky md:top-0">
      <div className="flex items-center justify-between gap-2 px-4 py-4">
        <Link href="/dashboard" className="rounded-sm focus-visible:outline-2 focus-visible:outline-mint-400">
          <Image src="/icon.png" alt="Axentra" width={28} height={28} />
        </Link>
      </div>
      <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-2 md:flex-1 md:flex-col md:overflow-visible">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-mint-400 ${
                active ? "bg-ink-900 text-mint-400" : "text-white/75 hover:bg-ink-900 hover:text-white"
              }`}
            >
              <Icon aria-hidden className="size-4" strokeWidth={1.75} />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <p className="truncate px-1 text-[13px] text-white/75" title={user?.email}>
          {user?.email}
        </p>
        <button
          type="button"
          onClick={signOut}
          className="mt-2 flex w-full items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium text-white/75 hover:bg-ink-900 hover:text-white focus-visible:outline-2 focus-visible:outline-mint-400"
        >
          <LogOut aria-hidden className="size-4" strokeWidth={1.75} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
