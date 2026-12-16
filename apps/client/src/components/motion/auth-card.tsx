"use client";

/**
 * AuthCard, adapted from https://motion-brew.com/components/auth-card
 *
 * Single-card sign-in / sign-up experience built with motion/react and Axentra tokens.
 * MIT License, Copyright (c) 2026 Md Eftakher.
 */

import { LoginSchema, RegisterSchema } from "@axentra/contracts";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, Unlock, User } from "lucide-react";
import { AnimatePresence, motion, type Transition, useReducedMotion } from "motion/react";
import Image from "next/image";
import * as React from "react";

function cn(...inputs: (string | false | null | undefined)[]): string {
  return inputs.filter(Boolean).join(" ");
}

export type AuthMode = "signin" | "signup";

export interface AuthDetails {
  mode: AuthMode;
  email: string;
  password: string;
  fullName?: string;
}

export interface AuthCardProps {
  defaultMode?: AuthMode;
  mode?: AuthMode;
  onModeChange?: (mode: AuthMode) => void;
  onSubmit?: (details: AuthDetails) => void | Promise<void>;
  googleHref?: string;
  logo?: React.ReactNode;
  className?: string;
}

const GLIDE = [0.22, 1, 0.36, 1] as const;
const SOFT: Transition = { type: "spring", stiffness: 360, damping: 30 };

const COPY = {
  signin: {
    title: "Welcome back",
    sub: "Sign in to pick up where you left off.",
    cta: "Sign in",
    busy: "Signing in",
    done: "Signed in",
    ask: "No account yet?",
    flip: "Create one",
  },
  signup: {
    title: "Create your account",
    sub: "Start tracking applications, drills, and readiness.",
    cta: "Create account",
    busy: "Creating account",
    done: "Account ready",
    ask: "Already have an account?",
    flip: "Sign in",
  },
} as const;

const passwordStrength = (pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string } => {
  if (!pw) return { score: 0, label: "At least 8 characters" };
  if (pw.length < 8) return { score: 1, label: "Too short (min 8 chars)" };
  let points = 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) points += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) points += 1;
  if (pw.length >= 12) points += 1;
  const clamped = Math.min(4, points) as 1 | 2 | 3 | 4;
  const labels = { 1: "Weak", 2: "Fair", 3: "Good", 4: "Strong" };
  return { score: clamped, label: labels[clamped] };
};

function Roll({ children, dir, still }: { children: string; dir: 1 | -1; still: boolean }) {
  return (
    <span className="relative inline-flex overflow-hidden align-bottom">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={children}
          initial={still ? { opacity: 0 } : { y: dir * 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={still ? { opacity: 0 } : { y: dir * -16, opacity: 0 }}
          transition={{ duration: 0.24, ease: GLIDE }}
          className="inline-block"
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export const AuthCard = React.forwardRef<HTMLDivElement, AuthCardProps>(function AuthCard(
  { defaultMode = "signin", mode: controlledMode, onModeChange, onSubmit, googleHref, logo, className },
  ref,
) {
  const still = !!useReducedMotion();
  const [internalMode, setInternalMode] = React.useState<AuthMode>(defaultMode);
  const mode = controlledMode ?? internalMode;
  const signup = mode === "signup";
  const dir: 1 | -1 = signup ? 1 : -1;
  const copy = COPY[mode];

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{ fullName?: string; email?: string; password?: string; root?: string }>({});
  const [status, setStatus] = React.useState<"idle" | "busy" | "done">("idle");
  const [shakeKey, setShakeKey] = React.useState(0);
  const [ctaHover, setCtaHover] = React.useState(false);

  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const strength = passwordStrength(password);

  const switchMode = () => {
    const next: AuthMode = signup ? "signin" : "signup";
    setFieldErrors({});
    setStatus("idle");
    if (controlledMode === undefined) setInternalMode(next);
    onModeChange?.(next);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "busy") return;

    if (signup) {
      const parsed = RegisterSchema.safeParse({ fullName, email, password });
      if (!parsed.success) {
        const nextErr: { fullName?: string; email?: string; password?: string } = {};
        for (const issue of parsed.error.issues) {
          const key = issue.path[0];
          if (key === "fullName" || key === "email" || key === "password") nextErr[key] = nextErr[key] ?? issue.message;
        }
        setFieldErrors(nextErr);
        setShakeKey((k) => k + 1);
        return;
      }
      setFieldErrors({});
      setStatus("busy");
      try {
        await onSubmit?.({ mode: "signup", email: parsed.data.email, password: parsed.data.password, fullName: parsed.data.fullName });
        setStatus("done");
      } catch (err) {
        setStatus("idle");
        setFieldErrors({ root: err instanceof Error ? err.message : "Authentication failed" });
        setShakeKey((k) => k + 1);
      }
      return;
    }

    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErr: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "email" || key === "password") nextErr[key] = nextErr[key] ?? issue.message;
      }
      setFieldErrors(nextErr);
      setShakeKey((k) => k + 1);
      return;
    }

    setFieldErrors({});
    setStatus("busy");
    try {
      await onSubmit?.({ mode: "signin", email: parsed.data.email, password: parsed.data.password });
      setStatus("done");
    } catch (err) {
      setStatus("idle");
      setFieldErrors({ root: err instanceof Error ? err.message : "Authentication failed" });
      setShakeKey((k) => k + 1);
    }
  };

  const fieldShell = (hasError: boolean, filled: boolean) =>
    cn(
      "relative flex items-center gap-2.5 rounded-xl border px-3.5 transition-all",
      hasError
        ? "border-status-danger bg-status-danger/[0.03] focus-within:ring-2 focus-within:ring-status-danger/25"
        : filled
          ? "border-ink-950/25 bg-surface focus-within:border-ink-950 focus-within:ring-2 focus-within:ring-ink-950/10"
          : "border-border bg-surface-muted/60 focus-within:border-ink-950 focus-within:bg-surface focus-within:ring-2 focus-within:ring-ink-950/10",
    );

  return (
    <motion.div
      ref={ref}
      key={shakeKey}
      animate={shakeKey > 0 && !still ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
      transition={{ duration: 0.36 }}
      className={cn("w-full max-w-[400px] rounded-2xl border border-border bg-surface p-7 text-ink-950 shadow-sm", className)}
    >
      <div className="flex flex-col items-start">
        <motion.div
          animate={still ? undefined : { rotate: signup ? 360 : 0 }}
          transition={{ duration: 0.55, ease: GLIDE }}
          className="mb-4"
        >
          {logo ?? <Image src="/axentra-logo.png" alt="Axentra" width={132} height={44} priority />}
        </motion.div>

        <h1 className="font-display text-2xl font-semibold tracking-tight text-ink-950">
          <Roll dir={dir} still={still}>
            {copy.title}
          </Roll>
        </h1>
        <p className="mt-1 text-[13px] text-text-muted">
          <Roll dir={dir} still={still}>
            {copy.sub}
          </Roll>
        </p>
      </div>

      <form onSubmit={handleFormSubmit} noValidate className="mt-5 flex flex-col gap-3.5">
        <AnimatePresence initial={false}>
          {signup && (
            <motion.div
              key="name-field"
              initial={still ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={still ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={still ? { duration: 0 } : SOFT}
              className="overflow-hidden"
            >
              <label htmlFor="auth-full-name" className="mb-1.5 block text-[12px] font-medium text-ink-950">
                Full name
              </label>
              <div className={fieldShell(Boolean(fieldErrors.fullName), fullName.trim().length > 0)}>
                <User className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                <input
                  id="auth-full-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Ada Lovelace"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: undefined }));
                  }}
                  className="h-10 w-full bg-transparent text-[14px] text-ink-950 placeholder:text-text-muted/70 focus:outline-none"
                />
              </div>
              {fieldErrors.fullName && (
                <p role="alert" className="mt-1 text-[12px] text-status-danger">
                  {fieldErrors.fullName}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div>
          <label htmlFor="auth-email" className="mb-1.5 block text-[12px] font-medium text-ink-950">
            Email
          </label>
          <div className={fieldShell(Boolean(fieldErrors.email), email.trim().length > 0)}>
            <Mail className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
              }}
              className="h-10 w-full bg-transparent text-[14px] text-ink-950 placeholder:text-text-muted/70 focus:outline-none"
            />
            {emailLooksValid && !fieldErrors.email && <CheckCircle2 className="h-4 w-4 shrink-0 text-mint-700" aria-hidden="true" />}
          </div>
          {fieldErrors.email && (
            <p role="alert" className="mt-1 text-[12px] text-status-danger">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="auth-password" className="mb-1.5 block text-[12px] font-medium text-ink-950">
            Password
          </label>
          <div className={fieldShell(Boolean(fieldErrors.password), password.length > 0)}>
            <Lock className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
            <input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              autoComplete={signup ? "new-password" : "current-password"}
              placeholder={signup ? "At least 8 characters" : "Enter your password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
              }}
              className="h-10 w-full bg-transparent text-[14px] text-ink-950 placeholder:text-text-muted/70 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="rounded p-1 text-text-muted hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-ink-950"
            >
              {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p role="alert" className="mt-1 text-[12px] text-status-danger">
              {fieldErrors.password}
            </p>
          )}

          <AnimatePresence initial={false}>
            {signup && (
              <motion.div
                key="pw-strength"
                initial={still ? { opacity: 0 } : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={still ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={still ? { duration: 0 } : SOFT}
                className="overflow-hidden"
              >
                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3, 4].map((step) => {
                    const active = strength.score >= step;
                    const barColor =
                      strength.score <= 1 ? "bg-status-danger" : strength.score === 2 ? "bg-status-warning" : "bg-mint-500";
                    return <span key={step} className={cn("h-1 flex-1 rounded-full transition-colors", active ? barColor : "bg-border")} />;
                  })}
                </div>
                <p className="mt-1 text-[11px] text-text-muted">{strength.label}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {fieldErrors.root && (
          <p role="alert" className="rounded-lg border border-status-danger/30 bg-status-danger/5 px-3 py-2 text-[12px] text-status-danger">
            {fieldErrors.root}
          </p>
        )}

        <motion.button
          type="submit"
          disabled={status === "busy"}
          onPointerEnter={() => setCtaHover(true)}
          onPointerLeave={() => setCtaHover(false)}
          whileTap={still || status === "busy" ? undefined : { scale: 0.985 }}
          className={cn(
            "relative mt-1 inline-flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl text-[14px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950 disabled:cursor-not-allowed",
            status === "done" ? "bg-mint-500 text-ink-950" : "bg-ink-950 text-white hover:bg-ink-900",
          )}
        >
          {status === "busy" && !still && (
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent"
              animate={{ x: ["-100%", "150%"] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
            />
          )}

          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={status}
              initial={still ? false : { y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={still ? undefined : { y: -14, opacity: 0 }}
              transition={{ duration: 0.22, ease: GLIDE }}
              className="flex items-center gap-2"
            >
              {status === "idle" && (
                <>
                  <Roll dir={dir} still={still}>
                    {copy.cta}
                  </Roll>
                  <motion.span animate={{ x: ctaHover && !still ? 3 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 24 }}>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </motion.span>
                </>
              )}
              {status === "busy" && (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{copy.busy}</span>
                </>
              )}
              {status === "done" && (
                <>
                  {signup ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <Unlock className="h-4 w-4" aria-hidden="true" />}
                  <span>{copy.done}</span>
                </>
              )}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </form>

      {googleHref && (
        <>
          <div className="my-5 flex items-center gap-3 text-[12px] text-text-muted" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            or continue with
            <span className="h-px flex-1 bg-border" />
          </div>

          <a
            href={googleHref}
            className="inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-surface px-4 text-[13px] font-medium text-ink-950 transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
          </a>
        </>
      )}

      <p className="mt-6 flex items-center justify-center gap-1.5 text-[13px] text-text-muted">
        <Roll dir={dir} still={still}>
          {copy.ask}
        </Roll>
        <button
          type="button"
          onClick={switchMode}
          className="cursor-pointer rounded-sm font-semibold text-mint-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ink-950"
        >
          <Roll dir={dir} still={still}>
            {copy.flip}
          </Roll>
        </button>
      </p>
    </motion.div>
  );
});
