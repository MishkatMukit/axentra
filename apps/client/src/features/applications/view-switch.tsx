"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const VIEWS = [
  { href: "/applications", label: "Table" },
  { href: "/applications/board", label: "Board" },
];

export function ViewSwitch() {
  const pathname = usePathname();
  return (
    <nav aria-label="Applications view" className="inline-flex rounded-md border border-border bg-surface p-0.5 text-[13px]">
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
