"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use } from "react";
import { Button } from "@/components/ui/button";
import { useTailorRun } from "@/features/resumes/api";
import { TailorDiffView } from "@/features/resumes/tailor-diff-view";

export default function TailorRunPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = use(params);
  const router = useRouter();
  const run = useTailorRun(runId);

  if (run.isPending) {
    return <div role="status" aria-label="Loading tailor analysis" className="h-96 max-w-5xl animate-pulse rounded-lg bg-border/60" />;
  }

  if (run.isError) {
    return (
      <div role="alert" className="flex max-w-3xl flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
        <p className="text-[15px]">Could not load tailor run: {run.error.message}</p>
        <Button variant="secondary" onClick={() => run.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <Link href="/resumes" className="inline-flex items-center gap-1 self-start text-[13px] text-text-muted hover:text-text">
        <ArrowLeft aria-hidden className="size-3.5" /> Resumes
      </Link>
      <h1 className="font-display text-2xl font-semibold">Tailoring diff</h1>
      <TailorDiffView
        key={`${run.data.id}:${run.data.status}`}
        run={run.data}
        onRetried={(nextId) => router.replace(`/resumes/tailor/${nextId}`)}
      />
    </div>
  );
}
