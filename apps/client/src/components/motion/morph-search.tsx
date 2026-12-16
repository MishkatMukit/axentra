"use client";

/**
 * MorphSearch, adapted from https://motion-brew.com/components/morph-search
 *
 * Morphing search pill -> floating card with per-letter reveal, sliding highlight,
 * keyboard navigation, and empty-state animation.
 * MIT License, Copyright (c) 2026 Md Eftakher.
 */

import { Meh, Search, X } from "lucide-react";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import * as React from "react";

function cn(...inputs: (string | false | null | undefined)[]): string {
  return inputs.filter(Boolean).join(" ");
}

const GLIDE = [0.22, 1, 0.36, 1] as const;

export interface SearchItem {
  title: string;
  subtitle?: string;
  href?: string;
  keywords?: string;
}

export interface MorphSearchHandle {
  focus: () => void;
}

export interface MorphSearchProps {
  items?: SearchItem[];
  placeholder?: string;
  limit?: number;
  onSelect?: (item: SearchItem) => void;
  clearOnSelect?: boolean;
  className?: string;
}

const DEFAULT_ITEMS: SearchItem[] = [
  { title: "Dashboard & readiness", subtitle: "Overview · Analytics" },
  { title: "Applications", subtitle: "Pipeline · Roles" },
  { title: "Kanban board", subtitle: "Pipeline · Stages" },
  { title: "Resumes", subtitle: "Documents · Master CV" },
  { title: "Prep drills", subtitle: "Practice · Topic & Generic" },
  { title: "Voice interviews", subtitle: "Practice · Mock sessions" },
];

function Highlight({ text, query }: { text: string; query: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[4px] bg-mint-500/20 px-px text-ink-950">{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </>
  );
}

export const MorphSearch = React.forwardRef<MorphSearchHandle, MorphSearchProps>(function MorphSearch(
  { items = DEFAULT_ITEMS, placeholder = "Search workspace…", limit = 6, onSelect, clearOnSelect = false, className },
  forwardedRef,
) {
  const reduceMotion = !!useReducedMotion();
  const uid = React.useId();
  const listId = `${uid}-list`;
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [card, animateCard] = useAnimate<HTMLDivElement>();
  const [query, setQuery] = React.useState("");
  const [focused, setFocused] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const [tilt, setTilt] = React.useState(0);

  React.useImperativeHandle(forwardedRef, () => ({ focus: () => inputRef.current?.focus() }), []);

  const q = query.trim();
  const results = React.useMemo(() => {
    if (!q) return [];
    const lower = q.toLowerCase();
    return items
      .filter((it) => `${it.title} ${it.subtitle ?? ""} ${it.keywords ?? ""}`.toLowerCase().includes(lower))
      .slice(0, limit);
  }, [items, q, limit]);

  const open = focused && q.length > 0;
  const lifted = focused || query.length > 0;

  const prevCount = React.useRef(results.length);
  React.useEffect(() => {
    if (open && results.length === 0 && prevCount.current !== 0 && !reduceMotion && card.current) {
      void animateCard(card.current, { x: [0, -6, 6, -4, 4, -2, 0] }, { duration: 0.4, ease: "easeOut" });
    }
    prevCount.current = results.length;
  }, [results.length, open, reduceMotion, animateCard, card]);

  const pick = (item: SearchItem) => {
    setQuery(clearOnSelect ? "" : item.title);
    setActive(0);
    onSelect?.(item);
    inputRef.current?.blur();
  };

  const clear = () => {
    setQuery("");
    setActive(0);
    inputRef.current?.focus();
  };

  return (
    <div className={cn("relative w-[320px] max-w-full", className)}>
      <motion.div
        ref={card}
        className={cn(
          "overflow-hidden rounded-[20px] border transition-colors duration-200",
          lifted ? "border-ink-950/25 bg-surface shadow-lg" : "border-border bg-surface-muted/80",
        )}
      >
        <div className="flex h-10 items-center gap-2.5 px-3.5">
          <motion.span
            animate={{ rotate: tilt, scale: focused ? 1.05 : 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 18 }}
            className={cn("flex shrink-0", focused ? "text-ink-950" : "text-text-muted")}
          >
            <Search className="size-4" strokeWidth={2} aria-hidden="true" />
          </motion.span>

          <div className="relative min-w-0 flex-1">
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={open && results[active] ? `${uid}-opt-${active}` : undefined}
              aria-label={placeholder}
              value={query}
              maxLength={40}
              placeholder={placeholder}
              spellCheck={false}
              onFocus={() => {
                setFocused(true);
                setTilt(-14);
                window.setTimeout(() => setTilt(0), 160);
              }}
              onBlur={() => setFocused(false)}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
                setTilt((t) => (t === 0 ? -8 : 0));
                window.setTimeout(() => setTilt(0), 120);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && results.length) {
                  e.preventDefault();
                  setActive((a) => (a + 1) % results.length);
                }
                if (e.key === "ArrowUp" && results.length) {
                  e.preventDefault();
                  setActive((a) => (a - 1 + results.length) % results.length);
                }
                if (e.key === "Enter" && open && results[active]) {
                  e.preventDefault();
                  pick(results[active]!);
                }
                if (e.key === "Escape") {
                  if (query) {
                    e.preventDefault();
                    setQuery("");
                  } else {
                    inputRef.current?.blur();
                  }
                }
              }}
              className="w-full bg-transparent text-[13px] text-transparent caret-ink-950 outline-none selection:bg-mint-500/20 selection:text-transparent placeholder:text-text-muted"
            />
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center whitespace-pre text-[13px] text-ink-950">
              {Array.from(query).map((ch, i) => (
                <motion.span
                  key={`${i}-${ch}`}
                  className="inline-block"
                  initial={reduceMotion ? false : { opacity: 0, y: 5, filter: "blur(3px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ duration: 0.24, ease: GLIDE }}
                >
                  {ch}
                </motion.span>
              ))}
            </span>
          </div>

          <AnimatePresence initial={false}>
            {query ? (
              <motion.button
                key="clear"
                type="button"
                aria-label="Clear search"
                onMouseDown={(e) => e.preventDefault()}
                onClick={clear}
                initial={{ opacity: 0, scale: 0.4, rotate: -90 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.4, rotate: 90 }}
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.85 }}
                transition={{ duration: 0.22, ease: GLIDE }}
                className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-text-muted transition-colors hover:bg-surface-muted hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-ink-950"
              >
                <X className="size-3.5" strokeWidth={2.25} aria-hidden="true" />
              </motion.button>
            ) : (
              <kbd className="hidden shrink-0 rounded border border-border bg-surface px-1.5 py-0.5 font-sans text-[10px] font-medium text-text-muted sm:inline-block">
                Ctrl K
              </kbd>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="results"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.26, ease: GLIDE }}
            >
              <div className="mx-3.5 h-px bg-border" />
              <ul id={listId} role="listbox" aria-label="Search results" className="relative p-1.5" onPointerLeave={() => setActive(0)}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {results.length ? (
                    results.map((item, i) => (
                      <motion.li
                        key={`${item.title}-${item.subtitle ?? ""}`}
                        id={`${uid}-opt-${i}`}
                        role="option"
                        aria-selected={i === active}
                        layout={!reduceMotion}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: GLIDE, delay: i * 0.03 } }}
                        exit={{ opacity: 0, transition: { duration: 0.1 } }}
                        transition={{ layout: { duration: 0.24, ease: GLIDE } }}
                        onPointerEnter={() => setActive(i)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => pick(item)}
                        className="relative cursor-pointer rounded-xl px-3 py-2"
                      >
                        {i === active && (
                          <motion.span
                            layoutId={`${uid}-hl`}
                            transition={{ type: "spring", stiffness: 460, damping: 32 }}
                            className="absolute inset-0 rounded-xl bg-surface-muted"
                          />
                        )}
                        <p className="relative truncate text-[13px] font-medium text-ink-950">
                          <Highlight text={item.title} query={q} />
                        </p>
                        {item.subtitle && <p className="relative mt-0.5 truncate text-[11px] text-text-muted">{item.subtitle}</p>}
                      </motion.li>
                    ))
                  ) : (
                    <motion.li
                      key="empty"
                      role="option"
                      aria-selected={false}
                      aria-disabled
                      initial="hidden"
                      animate="shown"
                      exit={{ opacity: 0, transition: { duration: 0.1 } }}
                      variants={{ shown: { transition: { staggerChildren: 0.05 } } }}
                      className="flex flex-col items-center px-4 pt-4 pb-3 text-center"
                    >
                      <motion.span
                        variants={{ hidden: { opacity: 0, scale: 0.7 }, shown: { opacity: 1, scale: 1 } }}
                        transition={{ type: "spring", stiffness: 420, damping: 22 }}
                        className="relative grid size-10 place-items-center rounded-full bg-surface-muted text-text-muted"
                      >
                        <motion.span
                          initial={{ rotate: 0 }}
                          animate={reduceMotion ? undefined : { rotate: [0, -12, 10, -6, 0] }}
                          transition={{ duration: 0.85, ease: "easeInOut", delay: 0.15 }}
                          className="flex"
                        >
                          <Meh className="size-4" strokeWidth={2} aria-hidden="true" />
                        </motion.span>
                        <motion.span
                          aria-hidden="true"
                          initial={{ opacity: 0, scale: 0.4, x: -4, y: 4 }}
                          animate={{ opacity: 1, scale: 1, x: 0, y: 0, rotate: reduceMotion ? 0 : [0, 14, -10, 6, 0] }}
                          transition={{ duration: 0.6, delay: 0.25 }}
                          className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full border border-border bg-surface text-[10px] font-semibold text-ink-950 shadow-xs"
                        >
                          ?
                        </motion.span>
                      </motion.span>
                      <p className="mt-2.5 max-w-full truncate text-[13px] font-medium text-ink-950">No matches for &ldquo;{q}&rdquo;</p>
                      <p className="mt-0.5 text-[11px] text-text-muted">Try another page, company, or skill.</p>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={clear}
                        className="mt-3 rounded-full border border-border bg-surface-muted px-3 py-1 text-[11px] font-medium text-ink-950 hover:bg-surface"
                      >
                        Clear search
                      </button>
                    </motion.li>
                  )}
                </AnimatePresence>
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <span className="sr-only" aria-live="polite">
        {open ? (results.length ? `${results.length} ${results.length === 1 ? "result" : "results"}` : "No matches") : ""}
      </span>
    </div>
  );
});
