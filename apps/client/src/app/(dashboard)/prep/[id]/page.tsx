"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use } from "react";
import { Button } from "@/components/ui/button";
import { usePrepSession } from "@/features/prep/api";
import { PrepSessionView } from "@/features/prep/prep-session-view";

export default function PrepSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const session = usePrepSession(id);

  if (session.isPending) {
    return <div role="status" aria-label="Loading prep session" className="h-96 max-w-4xl animate-pulse rounded-lg bg-border/60" />;
  }

  if (session.isError) {
    return (
      <div role="alert" className="flex max-w-3xl flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
        <p className="text-[15px]">Could not load prep session: {session.error.message}</p>
        <Button variant="secondary" onClick={() => session.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <Link href="/prep" className="inline-flex items-center gap-1 self-start text-[13px] text-text-muted hover:text-text">
        <ArrowLeft aria-hidden className="size-3.5" /> Prep sessions
      </Link>
      <PrepSessionView key={`${session.data.id}:${session.data.status}`} session={session.data} onRetried={(next) => router.replace(`/prep/${next}`)} />
    </div>
  );
}
