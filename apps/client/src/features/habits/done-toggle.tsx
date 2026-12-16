"use client";

import { Check } from "lucide-react";
import { AnimatedFollowButton } from "@/components/motion/animated-follow-button";

type Props = { done: boolean; label: string; disabled?: boolean; onToggle: () => Promise<void> };

/** The "Mark done" / "Done" switch shared by every habit type. Outlined when off, mint fill with ink text when on. */
export function DoneToggle({ done, label, disabled, onToggle }: Props) {
  return (
    <AnimatedFollowButton
      role="switch"
      aria-checked={done}
      aria-label={`${label}: ${done ? "done" : "not done"}`}
      disabled={disabled}
      isClicked={done}
      onClick={() => void onToggle()}
      animationType="up-to-down"
      initialText="Mark done"
      changeText={
        <>
          <Check aria-hidden className="size-3.5 stroke-[2.5]" />
          Done
        </>
      }
      // Ink on mint: white fails contrast on mint-500.
      className={`h-8 min-w-32 rounded-full border text-[13px] font-semibold text-ink-950 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950 disabled:cursor-not-allowed disabled:opacity-75 ${
        done
          ? "border-mint-500 bg-mint-500 hover:border-mint-400"
          : "border-border bg-surface hover:border-ink-950/35 hover:bg-surface-muted"
      }`}
      changeTextClassName="gap-1.5 bg-mint-500 text-ink-950 hover:bg-mint-400"
    />
  );
}
