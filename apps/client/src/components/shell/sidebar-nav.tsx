"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { SidebarNav as MotionSidebarNav, type SidebarSection } from "@/components/motion/sidebar-nav";
import type { Profile } from "@axentra/contracts";
import { useQuery } from "@tanstack/react-query";
import { useApplications } from "@/features/applications/api";
import { useToday } from "@/features/habits/api";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

// Item ids are the routes themselves, so navigating is just router.push(id).
const sections = (appsCount: number, habitsLeft: number): SidebarSection[] => [
  { label: "General", items: [{ id: "/dashboard", label: "Dashboard", icon: "home" }] },
  {
    label: "Pipeline & Prep",
    items: [
      { id: "/applications", label: "Applications", icon: "projects", badge: appsCount || undefined },
      { id: "/applications/board", label: "Kanban Board", icon: "apps" },
      { id: "/resumes", label: "Resumes", icon: "workflows" },
      { id: "/prep", label: "Prep Drills", icon: "agents" },
      { id: "/interviews", label: "Interviews", icon: "messages" },
    ],
  },
  // Settings lives on the account row at the bottom of the rail.
  { label: "Daily System", items: [{ id: "/habits", label: "Daily Habits", icon: "calendar", badge: habitsLeft || undefined }] },
];

const ROUTES = ["/dashboard", "/applications/board", "/applications", "/resumes", "/prep", "/interviews", "/habits"];

export function SidebarNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/profile/me") });
  const apps = useApplications({ page: 1, limit: 1 });
  const todayHabits = useToday();

  const scheduled = todayHabits.data?.habits.filter((h) => h.scheduledToday) ?? [];
  const habitsLeft = scheduled.filter((h) => h.rollup?.status !== "COMPLETED").length;
  // Longest matching prefix wins, so /applications/board does not light up Applications.
  const value = ROUTES.find((r) => pathname === r || pathname.startsWith(`${r}/`)) ?? "";

  return (
    // Phone: the component becomes a bottom bar, so pin it there; otherwise it is a flush, full-height rail joined to the top bar.
    <div className="sticky top-0 h-dvh shrink-0 max-sm:fixed max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:z-40 max-sm:h-auto">
      <MotionSidebarNav
        brand="AXENTRA"
        logo={
          <span className="flex size-7 items-center justify-center rounded-md bg-ink-950 p-1">
            <Image src="/icon.png" alt="" width={20} height={20} />
          </span>
        }
        sections={sections(apps.data?.meta.total ?? 0, habitsLeft)}
        value={value}
        onNavigate={(id) => router.push(id)}
        defaultOpen={[]}
        user={user ? { name: profile.data?.fullName || (user.email.split("@")[0] ?? user.email), email: user.email } : undefined}
        onSettings={() => router.push("/settings")}
        className="rounded-none border-r border-border shadow-none max-sm:border-t max-sm:border-r-0"
      />
    </div>
  );
}
