"use client";

import { type ResumeJson, ResumeJsonSchema } from "@axentra/contracts";
import { Plus, Trash2 } from "lucide-react";
import { type Control, type UseFormRegister, useFieldArray, useForm } from "react-hook-form";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";

// Comma-separated lists are edited as plain text and split on save
type Form = Omit<ResumeJson, "skills" | "projects"> & {
  skills: { category: string; items: string }[];
  projects: (Omit<ResumeJson["projects"][number], "techStack"> & { techStack: string })[];
};

const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

export const EMPTY_RESUME: ResumeJson = {
  basics: { fullName: "", email: "", phone: "", location: "", links: [] },
  summary: "",
  skills: [],
  experience: [],
  projects: [],
  education: [],
};

const toForm = (cv: ResumeJson): Form => ({
  ...cv,
  skills: cv.skills.map((s) => ({ category: s.category, items: s.items.join(", ") })),
  projects: cv.projects.map((p) => ({ ...p, techStack: p.techStack.join(", ") })),
});

const fromForm = (f: Form): ResumeJson => ({
  ...f,
  skills: f.skills.map((s) => ({ category: s.category, items: split(s.items) })),
  projects: f.projects.map((p) => ({ ...p, techStack: split(p.techStack) })),
});

function Section({ title, onAdd, addLabel, children }: { title: string; onAdd?: () => void; addLabel?: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <legend className="px-1 font-display text-[15px] font-semibold">{title}</legend>
      {children}
      {onAdd && (
        <Button variant="secondary" size="sm" className="self-start" onClick={onAdd}>
          <Plus aria-hidden className="size-3.5" /> {addLabel}
        </Button>
      )}
    </fieldset>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" aria-label={label} onClick={onClick} className="self-end">
      <Trash2 aria-hidden className="size-4" />
    </Button>
  );
}

function Bullets({ control, register, name, owner }: { control: Control<Form>; register: UseFormRegister<Form>; name: `experience.${number}.bullets` | `projects.${number}.bullets`; owner: string }) {
  const { fields, append, remove } = useFieldArray({ control, name });
  return (
    <div className="flex flex-col gap-2 border-l-2 border-border pl-3">
      {fields.map((field, i) => (
        <div key={field.id} className="flex items-start gap-2">
          <div className="flex-1">
            <TextAreaField label={`Bullet ${i + 1}`} rows={2} {...register(`${name}.${i}.text`)} />
          </div>
          <RemoveButton label={`Remove bullet ${i + 1} from ${owner}`} onClick={() => remove(i)} />
        </div>
      ))}
      <Button variant="ghost" size="sm" className="self-start" onClick={() => append({ bulletId: newId("b"), text: "" })}>
        <Plus aria-hidden className="size-3.5" /> Add bullet
      </Button>
    </div>
  );
}

type Props = { initial: ResumeJson; pending: boolean; serverError?: string; onSave: (cv: ResumeJson) => void };

export function ResumeEditor({ initial, pending, serverError, onSave }: Props) {
  const { control, register, handleSubmit } = useForm<Form>({ defaultValues: toForm(initial) });
  const links = useFieldArray({ control, name: "basics.links" });
  const skills = useFieldArray({ control, name: "skills" });
  const experience = useFieldArray({ control, name: "experience" });
  const projects = useFieldArray({ control, name: "projects" });
  const education = useFieldArray({ control, name: "education" });
  const [issues, setIssues] = useState<string[]>([]);

  // Validated with the shared contract so the editor and API never disagree
  const submit = (values: Form) => {
    const parsed = ResumeJsonSchema.safeParse(fromForm(values));
    if (!parsed.success) return setIssues(parsed.error.issues.map((i) => `${i.path.join(" › ") || "Resume"}: ${i.message}`));
    setIssues([]);
    onSave(parsed.data);
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      {(issues.length > 0 || serverError) && (
        <div role="alert" className="rounded-md border border-status-danger/40 bg-status-danger/5 p-3 text-[13px] text-status-danger">
          <p className="font-medium">Fix these before saving:</p>
          <ul className="mt-1 list-disc pl-5">
            {serverError && <li>{serverError}</li>}
            {issues.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      <Section title="Basics" onAdd={() => links.append({ label: "", url: "" })} addLabel="Add link">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Full name" autoComplete="name" {...register("basics.fullName")} />
          <TextField label="Email" type="email" autoComplete="email" {...register("basics.email")} />
          <TextField label="Phone" type="tel" autoComplete="tel" {...register("basics.phone")} />
          <TextField label="Location" {...register("basics.location")} />
        </div>
        {links.fields.map((field, i) => (
          <div key={field.id} className="grid items-end gap-3 sm:grid-cols-[1fr_2fr_auto]">
            <TextField label={`Link ${i + 1} label`} placeholder="GitHub" {...register(`basics.links.${i}.label`)} />
            <TextField label={`Link ${i + 1} URL`} type="url" placeholder="https://" {...register(`basics.links.${i}.url`)} />
            <RemoveButton label={`Remove link ${i + 1}`} onClick={() => links.remove(i)} />
          </div>
        ))}
      </Section>

      <Section title="Summary">
        <TextAreaField label="Professional summary" rows={4} {...register("summary")} />
      </Section>

      <Section title="Skills" onAdd={() => skills.append({ category: "", items: "" })} addLabel="Add skill group">
        {skills.fields.map((field, i) => (
          <div key={field.id} className="grid items-end gap-3 sm:grid-cols-[1fr_2fr_auto]">
            <TextField label={`Group ${i + 1}`} placeholder="Backend" {...register(`skills.${i}.category`)} />
            <TextField label={`Group ${i + 1} skills`} hint="Separate with commas" {...register(`skills.${i}.items`)} />
            <RemoveButton label={`Remove skill group ${i + 1}`} onClick={() => skills.remove(i)} />
          </div>
        ))}
      </Section>

      <Section
        title="Experience"
        onAdd={() => experience.append({ id: newId("exp"), company: "", role: "", startDate: "", endDate: "Present", bullets: [] })}
        addLabel="Add role"
      >
        {experience.fields.map((field, i) => (
          <div key={field.id} className="flex flex-col gap-3 border-t border-border pt-3 first:border-t-0 first:pt-0">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Company" {...register(`experience.${i}.company`)} />
              <TextField label="Role" {...register(`experience.${i}.role`)} />
              <TextField label="Start" placeholder="YYYY-MM" {...register(`experience.${i}.startDate`)} />
              <TextField label="End" placeholder="YYYY-MM or Present" {...register(`experience.${i}.endDate`)} />
            </div>
            <Bullets control={control} register={register} name={`experience.${i}.bullets`} owner={`role ${i + 1}`} />
            <RemoveButton label={`Remove role ${i + 1}`} onClick={() => experience.remove(i)} />
          </div>
        ))}
      </Section>

      <Section title="Projects" onAdd={() => projects.append({ id: newId("proj"), name: "", techStack: "", bullets: [] })} addLabel="Add project">
        {projects.fields.map((field, i) => (
          <div key={field.id} className="flex flex-col gap-3 border-t border-border pt-3 first:border-t-0 first:pt-0">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Project name" {...register(`projects.${i}.name`)} />
              <TextField label="Tech stack" hint="Separate with commas" {...register(`projects.${i}.techStack`)} />
            </div>
            <Bullets control={control} register={register} name={`projects.${i}.bullets`} owner={`project ${i + 1}`} />
            <RemoveButton label={`Remove project ${i + 1}`} onClick={() => projects.remove(i)} />
          </div>
        ))}
      </Section>

      <Section title="Education" onAdd={() => education.append({ institution: "", degree: "", graduationDate: "" })} addLabel="Add education">
        {education.fields.map((field, i) => (
          <div key={field.id} className="grid items-end gap-3 sm:grid-cols-[2fr_2fr_1fr_auto]">
            <TextField label="Institution" {...register(`education.${i}.institution`)} />
            <TextField label="Degree" {...register(`education.${i}.degree`)} />
            <TextField label="Graduated" placeholder="2024" {...register(`education.${i}.graduationDate`)} />
            <RemoveButton label={`Remove education ${i + 1}`} onClick={() => education.remove(i)} />
          </div>
        ))}
      </Section>

      <div className="sticky bottom-0 flex justify-end border-t border-border bg-surface-muted/95 py-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save as new version"}
        </Button>
      </div>
    </form>
  );
}
