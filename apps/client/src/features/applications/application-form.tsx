"use client";

import {
  type ApplicationDetail,
  type CreateApplicationInput,
  CreateApplicationSchema,
  JD_MAX_CHARS,
  JOB_STATUSES,
  JOB_TYPES,
  WORK_MODES,
} from "@axentra/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { JOB_TYPE_LABEL, STATUS_LABEL, WORK_MODE_LABEL } from "./labels";

type FormInput = z.input<typeof CreateApplicationSchema>;

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

const toForm = (a?: ApplicationDetail): FormInput =>
  a
    ? {
        companyName: a.companyName,
        position: a.position,
        appliedDate: a.appliedDate,
        status: a.status,
        jobType: a.jobType,
        workMode: a.workMode,
        location: a.location,
        jobUrl: a.jobUrl ?? "",
        salaryRange: a.salaryRange ?? "",
        jobDescriptionRaw: a.jobDescriptionRaw ?? "",
        notes: a.notes ?? "",
      }
    : { companyName: "", position: "", appliedDate: today(), status: "APPLIED", jobType: "FULL_TIME", workMode: "ONSITE", location: "" };

type Props = {
  initial?: ApplicationDetail;
  submitLabel: string;
  pending: boolean;
  error?: string;
  onSubmit: (input: CreateApplicationInput) => void;
};

// Shared by create and edit. On edit the status select is hidden: status moves through its own endpoint.
export function ApplicationForm({ initial, submitLabel, pending, error, onSubmit }: Props) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, CreateApplicationInput>({
    resolver: zodResolver(CreateApplicationSchema),
    defaultValues: toForm(initial),
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Company" error={errors.companyName?.message} {...register("companyName")} />
        <TextField label="Position" error={errors.position?.message} {...register("position")} />
        <TextField label="Applied on" type="date" error={errors.appliedDate?.message} {...register("appliedDate")} />
        <TextField label="Location" error={errors.location?.message} {...register("location")} />
        <Controller
          control={control}
          name="jobType"
          render={({ field }) => (
            <SelectField label="Job type" name={field.name} value={field.value} onValueChange={field.onChange}>
              {JOB_TYPES.map((t) => (
                <option key={t} value={t}>
                  {JOB_TYPE_LABEL[t]}
                </option>
              ))}
            </SelectField>
          )}
        />
        <Controller
          control={control}
          name="workMode"
          render={({ field }) => (
            <SelectField label="Work mode" name={field.name} value={field.value} onValueChange={field.onChange}>
              {WORK_MODES.map((m) => (
                <option key={m} value={m}>
                  {WORK_MODE_LABEL[m]}
                </option>
              ))}
            </SelectField>
          )}
        />
        {!initial && (
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <SelectField label="Status" name={field.name} value={field.value} onValueChange={field.onChange}>
                {JOB_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </SelectField>
            )}
          />
        )}
        <TextField label="Salary range" error={errors.salaryRange?.message} {...register("salaryRange")} />
      </div>
      <TextField label="Job posting URL" type="url" error={errors.jobUrl?.message} {...register("jobUrl")} />
      <TextAreaField
        label="Job description"
        rows={6}
        maxLength={JD_MAX_CHARS}
        hint="Paste the full posting. It is used for tailoring and prep."
        error={errors.jobDescriptionRaw?.message}
        {...register("jobDescriptionRaw")}
      />
      <TextAreaField label="Notes" rows={3} error={errors.notes?.message} {...register("notes")} />
      {error && (
        <p role="alert" className="text-[13px] text-status-danger">
          {error}
        </p>
      )}
      <Button type="submit" className="self-start" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
