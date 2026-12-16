"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { SidebarNav } from "@/components/shell/sidebar-nav";
import { useAuth } from "@/lib/auth";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "anonymous") router.replace("/sign-in");
  }, [status, router]);

  if (status !== "authenticated") {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center text-[13px] text-text-muted">
        Restoring your session…
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <SidebarNav />
      <main className="min-w-0 flex-1 bg-surface-muted px-4 py-6 md:px-8">{children}</main>
    </div>
  );
}
