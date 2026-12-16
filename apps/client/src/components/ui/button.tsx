import type { ButtonHTMLAttributes } from "react";

const variants = {
  // Mint fill + ink text: white on mint fails contrast (frontend-design.md section 2)
  primary: "bg-mint-500 text-ink-950 hover:bg-mint-400 disabled:opacity-60",
  secondary: "border border-border bg-surface text-text hover:bg-surface-muted disabled:opacity-60",
  ghost: "text-text-muted hover:bg-surface-muted hover:text-text",
  danger: "border border-status-danger/40 bg-surface text-status-danger hover:bg-status-danger/5",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: "sm" | "md";
};

export function Button({ variant = "primary", size = "md", className = "", type = "button", ...props }: Props) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950 disabled:cursor-not-allowed ${
        size === "sm" ? "h-8 px-3 text-[13px]" : "h-10 px-4 text-[15px]"
      } ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
