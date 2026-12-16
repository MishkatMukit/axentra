"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const VIEWS = [
  { href: "/habits", label: "Today" },
  { href: "/habits/matrix", label: "12 weeks" },
];

export function HabitsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Habits view" className="inline-flex rounded-md border border-border bg-surface p-0.5 text-[13px]">
      {VIEWS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={`rounded-sm px-3 py-1 font-medium focus-visible:outline-2 focus-visible:outline-ink-950 ${
            pathname === href ? "bg-ink-950 text-white" : "text-text-muted hover:text-text"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
