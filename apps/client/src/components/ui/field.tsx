"use client";

import {
  Children,
  type InputHTMLAttributes,
  isValidElement,
  type ReactNode,
  type TextareaHTMLAttributes,
  useId,
  useMemo,
} from "react";
import { Select, SelectItem, SelectPopup, type SelectSize, SelectTrigger, SelectValue } from "@/components/ui/select";

export const baseControlClass =
  "rounded-md border border-border bg-surface text-text placeholder:text-text-muted/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink-950 aria-invalid:border-status-danger disabled:bg-surface-muted";

export const controlClass = `w-full px-3 text-[15px] ${baseControlClass}`;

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

export type SelectOption = { value: string; label: string; disabled?: boolean };

type OptionElementProps = { value?: string | number; disabled?: boolean; children?: ReactNode };

const toOptionText = (node: ReactNode): string => {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(toOptionText).join("");
  return "";
};

function extractOptions(children: ReactNode): SelectOption[] {
  const out: SelectOption[] = [];
  for (const child of Children.toArray(children)) {
    if (!isValidElement(child)) continue;
    if (child.type === "option") {
      const optionProps = child.props as OptionElementProps;
      const optionLabel = toOptionText(optionProps.children);
      const optionValue = optionProps.value === undefined ? optionLabel : String(optionProps.value);
      out.push({ value: optionValue, label: optionLabel, disabled: optionProps.disabled });
    } else if (child.props && typeof child.props === "object" && "children" in child.props) {
      out.push(...extractOptions((child.props as { children?: ReactNode }).children));
    }
  }
  return out;
}

type SelectFieldProps = Base & {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
  size?: SelectSize;
  options?: readonly SelectOption[];
  onValueChange?: (value: string) => void;
  onChange?: (event: { target: { value: string; name?: string } }) => void;
  children?: ReactNode;
};

export function SelectField({
  label,
  error,
  hint,
  id: idProp,
  name,
  value,
  defaultValue,
  disabled,
  required,
  placeholder,
  className = "",
  size = "lg",
  options,
  onValueChange,
  onChange,
  children,
}: SelectFieldProps) {
  const items = useMemo(() => (options ? [...options] : extractOptions(children)), [options, children]);

  return (
    <Field label={label} error={error} hint={hint}>
      {(generatedId, describedBy) => {
        const triggerId = idProp ?? generatedId;
        return (
          <Select
            items={items}
            name={name}
            value={value}
            defaultValue={defaultValue}
            disabled={disabled}
            required={required}
            onValueChange={(next) => {
              const resolved = next === null || next === undefined ? "" : String(next);
              onValueChange?.(resolved);
              onChange?.({ target: { value: resolved, name } });
            }}
          >
            <SelectTrigger
              id={triggerId}
              size={size}
              aria-invalid={!!error || undefined}
              aria-describedby={describedBy}
              className={className}
            >
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectPopup>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value} disabled={item.disabled}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        );
      }}
    </Field>
  );
}
