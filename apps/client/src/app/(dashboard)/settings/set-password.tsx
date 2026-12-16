"use client";

import { type AuthUser, type SetPasswordInput, SetPasswordSchema } from "@axentra/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

// Shown only to Google-only accounts, so they can also sign in with email and password
export function SetPasswordSection() {
  const { user, setUser } = useAuth();
  const { register, handleSubmit, formState: { errors } } = useForm<SetPasswordInput>({
    resolver: zodResolver(SetPasswordSchema),
  });
  const save = useMutation({
    mutationFn: (input: SetPasswordInput) => api<AuthUser>("/auth/set-password", { method: "POST", body: input }),
    onSuccess: setUser,
  });

  if (user?.authProvider !== "GOOGLE") return null;

  return (
    <form
      onSubmit={handleSubmit((v) => save.mutate(v))}
      noValidate
      className="flex max-w-2xl flex-col gap-4 rounded-lg border border-border bg-surface p-6"
    >
      <h2 className="font-display text-lg font-semibold">Password</h2>
      <p className="text-[13px] text-text-muted">
        You sign in with Google. Add a password to also sign in with {user.email}.
      </p>
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters"
        error={errors.password?.message ?? (save.isError ? save.error.message : undefined)}
        {...register("password")}
      />
      <Button type="submit" variant="secondary" className="self-start" disabled={save.isPending}>
        {save.isPending ? "Saving…" : "Set password"}
      </Button>
    </form>
  );
}
