"use client";

import type { InterviewDetail } from "@axentra/contracts";
import { Mic, MicOff, PhoneOff, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useResumeInterview } from "./api";
import { clearProvisionPayload, readProvisionPayload, type StoredProvisionPayload } from "./turn-buffer";
import { useVoiceSession } from "./use-voice-session";

const formatClock = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const computeInitialElapsed = (interview: InterviewDetail) => {
  if (!interview.startedAt || interview.state !== "LIVE") return interview.durationSeconds;
  const wallElapsed = Math.max(0, Math.floor((Date.now() - Date.parse(interview.startedAt)) / 1000));
  return Math.min(interview.targetDurationSec * 2, Math.max(interview.durationSeconds, wallElapsed));
};

export function VoicePrompt({
  interview,
  onEnded,
  ending,
}: {
  interview: InterviewDetail;
  onEnded?: () => void;
  ending?: boolean;
}) {
  const [creds, setCreds] = useState<StoredProvisionPayload | null>(() => readProvisionPayload(interview.id));
  const [initialElapsed] = useState(() => computeInitialElapsed(interview));
  const voice = useVoiceSession(interview.id, interview.turns, initialElapsed);
  const resumeInterview = useResumeInterview(interview.id);

  const startWithCreds = (payload: StoredProvisionPayload) => {
    clearProvisionPayload(interview.id);
    setCreds(null);
    void voice.connect(payload);
  };

  const handleResume = async () => {
    try {
      const res = await resumeInterview.mutateAsync();
      await voice.connect(
        {
          ephemeralToken: res.voiceSession.ephemeralToken,
          model: res.voiceSession.model,
          voiceName: res.voiceSession.voiceName,
          wsTicket: res.wsTicket,
          elapsedSec: res.interview.durationSeconds,
        },
        res.lastAckedSequenceNumber,
      );
    } catch {
      // Error surfaced via resumeInterview.error
    }
  };

  const needsResume = !creds && voice.status === "idle";
  const canStartFresh = Boolean(creds) && voice.status === "idle";

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-4 rounded-lg border border-border bg-ink-950 p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`size-2.5 rounded-full ${
                voice.status === "live"
                  ? "bg-mint-400"
                  : voice.status === "connecting"
                    ? "bg-white/60"
                    : voice.status === "error"
                      ? "bg-status-danger"
                      : "bg-white/30"
              }`}
              aria-hidden
            />
            <div>
              <h2 className="font-display text-lg font-semibold">{interview.persona}</h2>
              <p className="text-[13px] text-white/75">
                {interview.mode === "TOPIC_BASED" && interview.topic
                  ? interview.topic
                  : interview.mode === "JOB_POST_BASED"
                    ? "Role-aligned mock interview"
                    : "Core technical mock interview"}{" "}
                · {interview.difficulty.toLowerCase()}
              </p>
            </div>
          </div>

          <div className="rounded-md border border-white/15 bg-ink-900 px-3 py-1.5 font-mono text-[14px] tabular-nums">
            {formatClock(voice.elapsedSec)} / {formatClock(interview.targetDurationSec)}
          </div>
        </div>

        <div aria-label="Live microphone waveform" className="flex h-16 items-center justify-center gap-1.5 rounded-md bg-ink-900 px-4">
          {voice.waveform.map((level, i) => (
            <motion.span
              key={i}
              animate={{ scaleY: level }}
              transition={{ duration: 0.12, ease: "easeOut" }}
              className={`h-12 w-1.5 origin-center rounded-sm ${voice.status === "live" && !voice.isMuted ? "bg-mint-400" : "bg-white/25"}`}
            />
          ))}
        </div>

        {voice.timeWarningSec !== null && (
          <p role="status" aria-live="polite" className="rounded-md border border-mint-400/40 bg-ink-900 px-3 py-2 text-[13px] text-mint-400 tabular-nums">
            Time warning: about {Math.ceil(voice.timeWarningSec / 60)} minute{voice.timeWarningSec > 60 ? "s" : ""} remaining.
          </p>
        )}

        {(voice.error || resumeInterview.isError) && (
          <p role="alert" className="rounded-md border border-status-danger/50 bg-status-danger/10 px-3 py-2 text-[13px] text-white">
            {resumeInterview.error?.message ?? voice.error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {canStartFresh ? (
              <Button variant="primary" size="sm" onClick={() => startWithCreds(creds!)}>
                <Mic aria-hidden className="size-4" /> Start voice session
              </Button>
            ) : needsResume ? (
              <Button variant="primary" size="sm" disabled={resumeInterview.isPending} onClick={() => void handleResume()}>
                <RotateCcw aria-hidden className="size-4" />
                {resumeInterview.isPending ? "Reconnecting…" : "Resume voice session"}
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                disabled={voice.status !== "live"}
                onClick={voice.toggleMute}
              >
                {voice.isMuted ? <MicOff aria-hidden className="size-4" /> : <Mic aria-hidden className="size-4" />}
                {voice.isMuted ? "Unmute mic" : "Mute mic"}
              </Button>
            )}
          </div>

          {onEnded && (
            <Button
              variant="danger"
              size="sm"
              disabled={ending}
              onClick={() => {
                voice.disconnect();
                onEnded();
              }}
            >
              <PhoneOff aria-hidden className="size-4" />
              {ending ? "Ending…" : "End interview"}
            </Button>
          )}
        </div>
      </section>

      <section className="rounded-lg border border-border bg-surface p-5">
        <h3 className="font-display text-[15px] font-semibold">Live transcript</h3>
        {voice.turns.length === 0 ? (
          <p className="mt-2 text-[14px] text-text-muted">
            {voice.status === "live"
              ? "Listening — speak when ready, or wait for the interviewer's opening question."
              : "Turns appear here as each utterance finishes."}
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {voice.turns.map((turn) => (
              <li key={turn.sequenceNumber} className="rounded-md border border-border bg-surface-muted p-3">
                <div className="flex items-center justify-between gap-2 text-[12px] text-text-muted">
                  <span className="font-semibold text-text">
                    {turn.speaker === "INTERVIEWER" ? interview.persona : "You"}
                  </span>
                  <span className="tabular-nums">
                    {formatClock(Math.floor(turn.startedOffsetMs / 1000))} · {turn.acked ? "Saved" : "Syncing…"}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-text">{turn.transcriptText}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
