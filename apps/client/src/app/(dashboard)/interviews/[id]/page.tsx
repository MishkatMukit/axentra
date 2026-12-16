"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { use } from "react";
import { Button } from "@/components/ui/button";
import { useEndInterview, useInterview } from "@/features/interviews/api";
import { VoicePrompt } from "@/features/interviews/voice-prompt";

export default function InterviewSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const interview = useInterview(id);
  const endInterview = useEndInterview(id);

  if (interview.isPending) {
    return <div role="status" aria-label="Loading interview" className="h-96 max-w-4xl animate-pulse rounded-lg bg-border/60" />;
  }

  if (interview.isError) {
    return (
      <div role="alert" className="flex max-w-3xl flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
        <p className="text-[15px]">Could not load interview: {interview.error.message}</p>
        <Button variant="secondary" onClick={() => interview.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <Link href="/interviews" className="inline-flex items-center gap-1 self-start text-[13px] text-text-muted hover:text-text">
        <ArrowLeft aria-hidden className="size-3.5" /> Interviews
      </Link>
      {interview.data.state === "PROVISIONED" || interview.data.state === "LIVE" ? (
        <>
          <VoicePrompt interview={interview.data} ending={endInterview.isPending} onEnded={() => endInterview.mutate()} />
          {endInterview.isError && (
            <p role="alert" className="text-[13px] text-status-danger">
              {endInterview.error.message}
            </p>
          )}
        </>
      ) : (
        <div className="rounded-lg border border-border bg-surface p-6">
          <h1 className="font-display text-lg font-semibold">Interview {interview.data.state.toLowerCase()}</h1>
          <p className="mt-1 text-[14px] text-text-muted">{interview.data.turns.length} transcript turns saved.</p>
        </div>
      )}
    </div>
  );
}
