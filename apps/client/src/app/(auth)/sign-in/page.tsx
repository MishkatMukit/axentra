"use client";

import { type LoginInput, LoginSchema } from "@axentra/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { GoogleButton } from "@/components/shell/google-button";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { useAuth } from "@/lib/auth";

export default function SignInPage() {
  const { signIn } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof LoginSchema>, unknown, LoginInput>({ resolver: zodResolver(LoginSchema) });

  const onSubmit = handleSubmit(async (input) => {
    try {
      await signIn(input);
    } catch (err) {
      setError("root", { message: (err as Error).message });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold">Sign in</h1>
      <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      {errors.root && (
        <p role="alert" className="text-[13px] text-status-danger">
          {errors.root.message}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
      <GoogleButton />
      <p className="text-[13px] text-text-muted">
        No account yet?{" "}
        <Link href="/sign-up" className="font-medium text-mint-700 underline-offset-2 hover:underline">
          Create one
        </Link>
      </p>
    </form>
  );
}
