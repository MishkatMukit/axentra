"use client";

import type { ReactNode } from "react";

const renderInline = (text: string): ReactNode[] =>
  text.split(/(`[^`]+`)/g).map((part, i) =>
    part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
      <code key={i} className="rounded-sm bg-surface-muted px-1 py-0.5 font-mono text-[13px] text-ink-950">
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    ),
  );

export function StudyBrief({ markdown }: { markdown: string }) {
  const blocks: ReactNode[] = [];
  const lines = markdown.split(/\r?\n/);
  let listItems: string[] = [];
  let codeLines: string[] | null = null;

  const flushList = (key: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={key} className="list-disc space-y-1 pl-5 text-[14px] leading-relaxed text-text">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInline(item)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((raw, idx) => {
    const line = raw.trimEnd();
    if (line.startsWith("```")) {
      flushList(`ul-${idx}`);
      if (codeLines) {
        blocks.push(
          <pre key={`code-${idx}`} className="overflow-x-auto rounded-md border border-border bg-surface-muted p-3 font-mono text-[13px] text-text">
            {codeLines.join("\n")}
          </pre>,
        );
        codeLines = null;
      } else {
        codeLines = [];
      }
      return;
    }
    if (codeLines) {
      codeLines.push(raw);
      return;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      flushList(`ul-${idx}`);
      return;
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      listItems.push(trimmed.slice(2));
      return;
    }
    flushList(`ul-${idx}`);
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h4 key={idx} className="font-display text-[14px] font-semibold text-text">
          {renderInline(trimmed.slice(4))}
        </h4>,
      );
    } else if (trimmed.startsWith("## ") || trimmed.startsWith("# ")) {
      const offset = trimmed.startsWith("## ") ? 3 : 2;
      blocks.push(
        <h3 key={idx} className="font-display text-[15px] font-semibold text-text">
          {renderInline(trimmed.slice(offset))}
        </h3>,
      );
    } else {
      blocks.push(
        <p key={idx} className="text-[14px] leading-relaxed text-text">
          {renderInline(trimmed)}
        </p>,
      );
    }
  });
  flushList("ul-end");

  return <div className="flex flex-col gap-2.5">{blocks}</div>;
}
