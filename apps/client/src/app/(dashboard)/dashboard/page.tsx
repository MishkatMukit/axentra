"use client";

import { useAuth } from "@/lib/auth";

export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <div className="flex flex-col gap-2">
      <h1 className="font-display text-2xl font-semibold">Dashboard</h1>
      <p className="text-[15px] text-text-muted">Signed in as {user?.email}.</p>
    </div>
  );
}
