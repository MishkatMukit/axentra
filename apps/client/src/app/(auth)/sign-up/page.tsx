"use client";

import { AuthCard } from "@/components/motion/auth-card";
import { useAuth } from "@/lib/auth";

export default function SignUpPage() {
  const { signIn, signUp } = useAuth();

  return (
    <AuthCard
      defaultMode="signup"
      onModeChange={(next) => {
        window.history.replaceState(null, "", next === "signup" ? "/sign-up" : "/sign-in");
      }}
      googleHref={`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/google`}
      onSubmit={async (details) => {
        if (details.mode === "signup") {
          await signUp({ fullName: details.fullName ?? "", email: details.email, password: details.password });
        } else {
          await signIn({ email: details.email, password: details.password });
        }
      }}
    />
  );
}
