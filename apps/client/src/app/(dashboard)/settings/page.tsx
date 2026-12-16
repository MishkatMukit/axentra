"use client";

import { type Profile, UpdateProfileSchema } from "@axentra/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { api } from "@/lib/api";
import { SetPasswordSection } from "./set-password";

// Target roles are edited as one comma-separated line
const FormSchema = UpdateProfileSchema.required().extend({
  targetRoles: z.string().transform((s) => s.split(",").map((r) => r.trim()).filter(Boolean)),
});
type FormInput = z.input<typeof FormSchema>;
type FormOutput = z.output<typeof FormSchema>;

const toForm = (p: Profile): FormInput => ({
  fullName: p.fullName,
  headline: p.headline ?? "",
  bio: p.bio ?? "",
  location: p.location ?? "",
  targetRoles: p.targetRoles.join(", "),
  githubUrl: p.githubUrl ?? "",
  linkedinUrl: p.linkedinUrl ?? "",
  portfolioUrl: p.portfolioUrl ?? "",
  timezone: p.timezone,
  dayCutoffHour: p.dayCutoffHour,
});

const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/profile/me") });
  const timeZones = useMemo(() => Intl.supportedValuesOf("timeZone"), []);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormInput, unknown, FormOutput>({ resolver: zodResolver(FormSchema) });

  useEffect(() => {
    if (profile.data) reset(toForm(profile.data));
  }, [profile.data, reset]);

  const save = useMutation({
    mutationFn: (input: FormOutput) => api<Profile>("/profile/me", { method: "PATCH", body: input }),
    onSuccess: (data) => {
      queryClient.setQueryData(["profile"], data);
      reset(toForm(data));
    },
  });

  if (profile.isPending) {
    return (
      <div role="status" aria-label="Loading profile" className="max-w-2xl animate-pulse space-y-4">
        <div className="h-8 w-40 rounded-md bg-border" />
        <div className="h-96 rounded-lg bg-border/60" />
      </div>
    );
  }
  if (profile.isError) {
    return (
      <div role="alert" className="max-w-2xl rounded-lg border border-border bg-surface p-6">
        <p className="text-[15px]">Could not load your profile: {profile.error.message}</p>
        <Button variant="secondary" className="mt-4" onClick={() => profile.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="flex max-w-2xl flex-col gap-6">
        <h1 className="font-display text-2xl font-semibold">Settings</h1>

        <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-semibold">Profile</h2>
          <TextField label="Full name" error={errors.fullName?.message} {...register("fullName")} />
          <TextField label="Headline" placeholder="Full-Stack & Backend Engineer" error={errors.headline?.message} {...register("headline")} />
          <TextField label="Location" error={errors.location?.message} {...register("location")} />
          <TextField
            label="Target roles"
            hint="Separate roles with commas"
            error={errors.targetRoles?.message}
            {...register("targetRoles")}
          />
          <TextAreaField label="Bio" rows={4} error={errors.bio?.message} {...register("bio")} />
        </section>

        <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-semibold">Links</h2>
          <TextField label="GitHub" type="url" error={errors.githubUrl?.message} {...register("githubUrl")} />
          <TextField label="LinkedIn" type="url" error={errors.linkedinUrl?.message} {...register("linkedinUrl")} />
          <TextField label="Portfolio" type="url" error={errors.portfolioUrl?.message} {...register("portfolioUrl")} />
        </section>

        <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-semibold">Day boundaries</h2>
          <Controller
            control={control}
            name="timezone"
            render={({ field }) => (
              <SelectField label="Time zone" name={field.name} value={field.value ?? ""} error={errors.timezone?.message} onValueChange={field.onChange}>
                {timeZones.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </SelectField>
            )}
          />
          <Controller
            control={control}
            name="dayCutoffHour"
            render={({ field }) => (
              <SelectField
                label="Day starts at"
                name={field.name}
                value={field.value === undefined ? "0" : String(field.value)}
                hint="Habit check-ins before this hour count toward the previous day"
                error={errors.dayCutoffHour?.message}
                onValueChange={(v) => field.onChange(Number(v))}
              >
                {Array.from({ length: 13 }, (_, h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </SelectField>
            )}
          />
        </section>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={!isDirty || save.isPending}>
            {save.isPending ? "Saving…" : "Save changes"}
          </Button>
          <p role="status" className="text-[13px]">
            {save.isError ? (
              <span className="text-status-danger">{save.error.message}</span>
            ) : save.isSuccess && !isDirty ? (
              <span className="text-status-success">Saved</span>
            ) : null}
          </p>
        </div>
      </form>
      <SetPasswordSection />
    </div>
  );
}
