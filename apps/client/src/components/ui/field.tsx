import { type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes, useId } from "react";

export const controlClass =
  "w-full rounded-md border border-border bg-surface px-3 text-[15px] text-text placeholder:text-text-muted/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink-950 aria-invalid:border-status-danger disabled:bg-surface-muted";

type FieldProps = { label: string; error?: string; hint?: string; children: (id: string, describedBy?: string) => ReactNode };

// Label, control and error wired together for screen readers
export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-text">
        {label}
      </label>
      {children(id, describedBy)}
      {error ? (
        <p id={`${id}-error`} className="text-[13px] text-status-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type Base = { label: string; error?: string; hint?: string };

export function TextField({ label, error, hint, className = "", ...props }: Base & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, describedBy) => (
        <input id={id} aria-invalid={!!error} aria-describedby={describedBy} className={`h-10 ${controlClass} ${className}`} {...props} />
      )}
    </Field>
  );
}

export function TextAreaField({ label, error, hint, className = "", ...props }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, describedBy) => (
        <textarea id={id} aria-invalid={!!error} aria-describedby={describedBy} className={`py-2 ${controlClass} ${className}`} {...props} />
      )}
    </Field>
  );
}

export function SelectField({ label, error, hint, className = "", children, ...props }: Base & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, describedBy) => (
        <select id={id} aria-invalid={!!error} aria-describedby={describedBy} className={`h-10 ${controlClass} ${className}`} {...props}>
          {children}
        </select>
      )}
    </Field>
  );
}
