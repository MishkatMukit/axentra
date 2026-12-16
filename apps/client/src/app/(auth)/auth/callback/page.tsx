"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "@/lib/auth";

// The API redirected here after Google: the refresh cookie is set, and AuthProvider's
// startup refresh turns it into a session. The (auth) layout then moves on to /dashboard.
function CallbackStatus() {
  const error = useSearchParams().get("error");
  const { status } = useAuth();

  if (error || status === "anonymous") {
    return (
      <div role="alert" className="flex flex-col gap-3">
        <h1 className="font-display text-xl font-semibold">Google sign-in did not finish</h1>
        <p className="text-[15px] text-text-muted">{error ?? "Your session could not be started."}</p>
        <Link href="/sign-in" className="text-[13px] font-medium text-mint-700 underline-offset-2 hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <p role="status" className="text-[15px] text-text-muted">
      Signing you in with Google…
    </p>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense>
      <CallbackStatus />
    </Suspense>
  );
}
