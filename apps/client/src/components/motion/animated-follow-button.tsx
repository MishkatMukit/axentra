"use client";

import { AnimatePresence, motion, type HTMLMotionProps } from "motion/react";
import type React from "react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const ANIMATIONS = {
  "up-to-down": { initial: { y: -20, opacity: 0 }, animate: { y: 0, opacity: 1 }, exit: { y: -20, opacity: 0 } },
  "down-to-up": { initial: { y: 20, opacity: 0 }, animate: { y: 0, opacity: 1 }, exit: { y: 20, opacity: 0 } },
  "left-to-right": { initial: { x: -20, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { x: -20, opacity: 0 } },
  "right-to-left": { initial: { x: 20, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { x: 20, opacity: 0 } },
  "zoom-in": { initial: { scale: 0.8, opacity: 0 }, animate: { scale: 1, opacity: 1 }, exit: { scale: 0.8, opacity: 0 } },
  "zoom-out": { initial: { scale: 1.2, opacity: 0 }, animate: { scale: 1, opacity: 1 }, exit: { scale: 1.2, opacity: 0 } },
} as const;

export interface AnimatedFollowButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  initialText: React.ReactElement | string;
  changeText: React.ReactElement | string;
  changeTextClassName?: string;
  animationType?: keyof typeof ANIMATIONS;
  /** Optional controlled toggle state; falls back to internal state when omitted. */
  isClicked?: boolean;
}

/** Pill button with directional entrance/exit label morphing on toggle (Animata AnimatedFollowButton). */
export function AnimatedFollowButton({
  initialText,
  changeText,
  className,
  changeTextClassName,
  animationType = "up-to-down",
  isClicked: controlledClicked,
  type = "button",
  onClick,
  ...props
}: AnimatedFollowButtonProps) {
  const [internalClicked, setInternalClicked] = useState(false);
  const clicked = controlledClicked ?? internalClicked;
  const animation = ANIMATIONS[animationType];

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (controlledClicked === undefined) setInternalClicked((prev) => !prev);
    onClick?.(event);
  };

  return (
    <motion.button
      type={type}
      className={cn(
        "relative flex h-12 min-w-40 cursor-pointer items-center justify-center overflow-hidden rounded-full text-sm font-semibold",
        className,
      )}
      onClick={handleClick}
      {...props}
    >
      <AnimatePresence mode="wait" initial={false}>
        {clicked ? (
          <motion.span
            key="clicked"
            className={cn("relative flex h-full w-full items-center justify-center px-5", changeTextClassName)}
            transition={{ duration: 0.16, ease: "easeOut" }}
            {...animation}
          >
            {changeText}
          </motion.span>
        ) : (
          <motion.span
            key="not-clicked"
            className="relative flex h-full w-full items-center justify-center px-5"
            transition={{ duration: 0.16, ease: "easeOut" }}
            {...animation}
          >
            {initialText}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export default AnimatedFollowButton;
