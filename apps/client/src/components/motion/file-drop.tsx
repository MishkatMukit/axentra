"use client";

/**
 * FileDrop, adapted from https://motion-brew.com/components/file-drop
 *
 * Self-contained drag-and-drop file uploader built with motion/react and Axentra tokens.
 * MIT License, Copyright (c) 2026 Md Eftakher.
 */

import { CheckCircle2, CloudUpload, FileText, Trash2, X } from "lucide-react";
import { AnimatePresence, motion, type MotionValue, type Transition, useAnimationControls, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import * as React from "react";

function cn(...inputs: (string | false | null | undefined)[]): string {
  return inputs.filter(Boolean).join(" ");
}

export interface FileDropHandle {
  add: (files: File[]) => void;
}

export interface FileDropProps {
  /** Accepted MIME types or file extensions (e.g. [".json", ".txt", ".md"]). */
  accept?: string[];
  /** Largest file in bytes. Default 10 MB. */
  maxSize?: number;
  /** Allow multiple files at once. Default true. */
  multiple?: boolean;
  /** Card title. Default "Upload files". */
  title?: string;
  /** Accessible label for the drop zone. */
  ariaLabel?: string;
  /** Custom upload handler. Call `progress` with 0..1. Reject to mark the row failed. */
  upload?: (file: File, progress: (p: number) => void) => Promise<void>;
  /** Called each time a file finishes uploading. */
  onUploaded?: (file: File) => void;
  className?: string;
}

type Status = "uploading" | "done" | "error";

interface Item {
  id: string;
  file: File;
  url: string | null;
  status: Status;
  error?: string;
  delay: number;
}

const POP: Transition = { type: "spring", stiffness: 520, damping: 30 };
const SOFT: Transition = { type: "spring", stiffness: 340, damping: 32 };
const GLIDE = [0.22, 1, 0.36, 1] as const;
const DEFAULT_ACCEPT = ["image/png", "image/jpeg", "image/gif"];

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatKinds = (accept: string[]) =>
  accept.map((entry) => {
    if (entry.startsWith(".")) return entry.slice(1).toUpperCase();
    const part = entry.split("/")[1] ?? entry;
    return part.replace("jpeg", "jpg").toUpperCase();
  });

const matchesAccept = (file: File, accept: string[]) => {
  if (accept.length === 0) return true;
  const lowerName = file.name.toLowerCase();
  return accept.some((rule) => {
    const r = rule.toLowerCase();
    if (r.startsWith(".")) return lowerName.endsWith(r);
    if (r.endsWith("/*")) return file.type.toLowerCase().startsWith(r.slice(0, -1));
    return file.type.toLowerCase() === r;
  });
};

async function simulateUpload(_file: File, progress: (p: number) => void) {
  for (const step of [0.25, 0.6, 0.9, 1]) {
    await new Promise((r) => setTimeout(r, 120));
    progress(step);
  }
}

function ProgressBar({ value, still }: { value: MotionValue<number>; still: boolean }) {
  const width = useTransform(value, (v) => `${Math.round(v * 100)}%`);
  return (
    <div className="relative mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
      <motion.div className="relative h-full rounded-full bg-mint-500" style={{ width }}>
        {!still && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent"
            animate={{ x: ["-100%", "150%"] }}
            transition={{ duration: 1.1, ease: "easeInOut", repeat: Infinity }}
          />
        )}
      </motion.div>
    </div>
  );
}

function FileRow({
  item,
  still,
  upload,
  onDone,
  onError,
  onRemove,
}: {
  item: Item;
  still: boolean;
  upload: NonNullable<FileDropProps["upload"]>;
  onDone: (id: string) => void;
  onError: (id: string, message: string) => void;
  onRemove: (id: string) => void;
}) {
  const value = useMotionValue(item.status === "error" ? 1 : 0);
  const develop = useTransform(value, (v) => (still ? "none" : `blur(${((1 - v) * 3).toFixed(2)}px)`));
  const percent = useTransform(value, (v) => `${Math.round(v * 100)}%`);
  const started = React.useRef(false);
  const [hovered, setHovered] = React.useState(false);

  const done = item.status === "done";
  const failed = item.status === "error";

  React.useEffect(() => {
    if (item.status !== "uploading" || started.current) return;
    started.current = true;
    void upload(item.file, (p) => value.set(Math.max(value.get(), Math.min(1, p))))
      .then(() => {
        value.set(1);
        onDone(item.id);
      })
      .catch((err) => {
        value.set(1);
        onError(item.id, err instanceof Error ? err.message : "Upload failed");
      });
  }, [item, upload, value, onDone, onError]);

  return (
    <motion.li
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      layout={!still}
      initial={still ? { opacity: 0 } : { opacity: 0, height: 0, y: 10 }}
      animate={
        failed && !still
          ? { opacity: 1, height: "auto", y: 0, x: [0, -6, 6, -4, 4, 0] }
          : { opacity: 1, height: "auto", y: 0, x: 0 }
      }
      exit={still ? { opacity: 0 } : { opacity: 0, height: 0, scale: 0.96 }}
      transition={still ? { duration: 0 } : { ...SOFT, delay: done || failed ? 0 : item.delay, x: { duration: 0.35 } }}
      className="relative overflow-hidden pb-1.5"
    >
      <div className="relative flex items-center gap-3 overflow-hidden rounded-xl border border-border bg-surface-muted/40 p-2.5">
        {done && !still && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-mint-500/12 to-transparent"
            initial={{ opacity: 0, x: "-60%" }}
            animate={{ opacity: [0, 1, 0], x: "60%" }}
            transition={{ duration: 0.85, ease: "easeOut" }}
          />
        )}

        <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface">
          {item.url ? (
            <motion.img src={item.url} alt="" className="size-full object-cover" style={{ filter: develop }} />
          ) : (
            <FileText className="h-4 w-4 text-ink-950" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[13px] font-medium text-ink-950">{item.file.name}</p>
            {item.status === "uploading" && <motion.span className="shrink-0 text-[11px] tabular-nums text-text-muted">{percent}</motion.span>}
          </div>

          {item.status === "uploading" ? (
            <ProgressBar value={value} still={still} />
          ) : (
            <p className={cn("mt-0.5 text-[12px]", failed ? "text-status-danger" : "text-mint-700")}>
              {failed ? item.error : `${formatSize(item.file.size)} · Ready`}
            </p>
          )}
        </div>

        <button
          type="button"
          aria-label={done ? `Remove ${item.file.name}` : item.status === "uploading" ? `Cancel ${item.file.name}` : `Remove ${item.file.name}`}
          onClick={() => onRemove(item.id)}
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-ink-950",
            done && !hovered
              ? "bg-mint-500/15 text-mint-700"
              : done
                ? "bg-status-danger/10 text-status-danger hover:bg-status-danger/15"
                : "text-text-muted hover:bg-surface hover:text-ink-950",
          )}
        >
          {done && !hovered ? (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          ) : done ? (
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <X className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </motion.li>
  );
}

export const FileDrop = React.forwardRef<FileDropHandle, FileDropProps>(function FileDrop(
  {
    accept = DEFAULT_ACCEPT,
    maxSize = 10 * 1024 * 1024,
    multiple = true,
    title = "Upload files",
    ariaLabel = "Drop files here or press to browse",
    upload = simulateUpload,
    onUploaded,
    className,
  },
  ref,
) {
  const still = !!useReducedMotion();
  const input = React.useRef<HTMLInputElement>(null);
  const depth = React.useRef(0);
  const seq = React.useRef(0);
  const zone = React.useRef<HTMLDivElement>(null);
  const tile = useAnimationControls();
  const urls = React.useRef<string[]>([]);

  const [over, setOver] = React.useState(false);
  const [hover, setHover] = React.useState(false);
  const [items, setItems] = React.useState<Item[]>([]);
  const [ripples, setRipples] = React.useState<{ id: number; x: number; y: number }[]>([]);
  const [glow, setGlow] = React.useState(0);

  React.useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const kinds = React.useMemo(() => formatKinds(accept), [accept]);

  const add = React.useCallback(
    (files: File[], at?: { x: number; y: number }) => {
      if (!files.length) return;
      const incoming = multiple ? files : [files[0]!];
      const box = zone.current?.getBoundingClientRect();
      if (box && !still) {
        const x = at ? at.x - box.left : box.width / 2;
        const y = at ? at.y - box.top : box.height / 2;
        setRipples((r) => [...r.slice(-3), { id: ++seq.current, x, y }]);
        void tile.start({
          y: [0, 6, -2, 0],
          scale: [1, 0.9, 1.04, 1],
          transition: { duration: 0.45, ease: GLIDE },
        });
      }

      const next = incoming.map<Item>((file, i) => {
        const isImg = file.type.startsWith("image/");
        const url = isImg ? URL.createObjectURL(file) : null;
        if (url) urls.current.push(url);

        const bad = !matchesAccept(file, accept)
          ? `Unsupported file. Use ${kinds.join(", ")}`
          : file.size > maxSize
            ? `Too large. Max ${formatSize(maxSize)}`
            : undefined;

        return {
          id: `file-${++seq.current}`,
          file,
          url,
          status: bad ? "error" : "uploading",
          error: bad,
          delay: still ? 0 : 0.08 + i * 0.06,
        };
      });
      setItems((list) => [...next.reverse(), ...list].slice(0, 6));
    },
    [accept, kinds, maxSize, multiple, still, tile],
  );

  React.useImperativeHandle(ref, () => ({ add }), [add]);

  const finish = React.useCallback(
    (id: string) => {
      setGlow((g) => g + 1);
      setItems((list) =>
        list.map((it) => {
          if (it.id !== id) return it;
          onUploaded?.(it.file);
          return { ...it, status: "done" as const };
        }),
      );
    },
    [onUploaded],
  );

  const fail = React.useCallback((id: string, message: string) => {
    setItems((list) => list.map((it) => (it.id === id ? { ...it, status: "error" as const, error: message } : it)));
  }, []);

  const remove = React.useCallback((id: string) => setItems((list) => list.filter((it) => it.id !== id)), []);

  const busy = items.filter((i) => i.status === "uploading").length;
  const uploaded = items.filter((i) => i.status === "done").length;

  return (
    <div
      className={cn(
        "relative isolate w-full rounded-xl border border-border bg-surface p-5 text-ink-950 shadow-xs",
        className,
      )}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
        {glow > 0 && !still && (
          <motion.span
            key={glow}
            className="absolute inset-0"
            style={{
              background: "radial-gradient(120% 55% at 50% 100%, rgba(0,189,155,0.16), rgba(0,189,155,0.05) 55%, transparent 80%)",
            }}
            initial={{ opacity: 0, y: "50%" }}
            animate={{ opacity: [0, 1, 1, 0], y: ["50%", "8%", "0%", "0%"] }}
            transition={{ duration: 1.6, times: [0, 0.4, 0.7, 1], ease: "easeOut" }}
          />
        )}
      </span>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-[15px] font-semibold tracking-tight text-ink-950">{title}</p>
        <span className="text-[12px] tabular-nums text-text-muted">
          {items.length ? `${uploaded} of ${items.length} ready` : `${kinds.join(", ")} up to ${formatSize(maxSize)}`}
        </span>
      </div>

      <motion.div
        ref={zone}
        role="button"
        tabIndex={0}
        aria-label={ariaLabel}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            input.current?.click();
          }
        }}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onDragEnter={(e) => {
          e.preventDefault();
          depth.current += 1;
          setOver(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDragLeave={() => {
          depth.current = Math.max(0, depth.current - 1);
          if (depth.current === 0) setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          depth.current = 0;
          setOver(false);
          if (e.dataTransfer.files.length) add([...e.dataTransfer.files], { x: e.clientX, y: e.clientY });
        }}
        className={cn(
          "relative mt-3 flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed px-4 py-7 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950",
          over ? "border-mint-500 bg-mint-500/10" : hover ? "border-ink-950/35 bg-surface-muted/70" : "border-border bg-surface-muted/40",
        )}
      >
        {ripples.map((rp) => (
          <motion.span
            key={rp.id}
            aria-hidden="true"
            initial={{ scale: 0, opacity: 0.35 }}
            animate={{ scale: 12, opacity: 0 }}
            transition={{ duration: 0.65, ease: "easeOut" }}
            onAnimationComplete={() => setRipples((list) => list.filter((x) => x.id !== rp.id))}
            className="pointer-events-none absolute size-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mint-500/30"
            style={{ left: rp.x, top: rp.y }}
          />
        ))}

        <motion.span animate={tile} className="relative">
          <AnimatePresence>
            {busy > 0 && (
              <motion.span
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.08 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none absolute -inset-[5px] overflow-hidden rounded-2xl p-[1.5px]"
                style={{
                  mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
                  WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
                  WebkitMaskComposite: "xor",
                }}
              >
                <motion.span
                  className="absolute top-1/2 left-1/2 size-[200%] -translate-x-1/2 -translate-y-1/2"
                  style={{
                    background: "conic-gradient(from 0deg, transparent 0deg, transparent 200deg, #00bd9b 330deg, transparent 360deg)",
                  }}
                  animate={still ? undefined : { rotate: 360 }}
                  transition={{ duration: 1, ease: "linear", repeat: Infinity }}
                />
              </motion.span>
            )}
          </AnimatePresence>

          <motion.span
            animate={{ y: over && !still ? -4 : 0, scale: over && !still ? 1.06 : 1 }}
            transition={POP}
            className={cn(
              "grid size-11 place-items-center rounded-xl transition-colors",
              over ? "bg-ink-950 text-mint-400" : "bg-ink-950/6 text-ink-950",
            )}
          >
            <CloudUpload className="h-5 w-5" aria-hidden="true" />
          </motion.span>
        </motion.span>

        <span className="mt-3 text-[13px] font-medium text-ink-950">
          {over ? (
            "Release to upload"
          ) : busy > 0 ? (
            `Processing ${busy} ${busy === 1 ? "file" : "files"}…`
          ) : (
            <>
              Drop file here or <span className="font-semibold text-mint-700 underline underline-offset-4">browse</span>
            </>
          )}
        </span>
        <span className="mt-1 text-[11px] text-text-muted">
          {kinds.join(", ")} · max {formatSize(maxSize)}
        </span>

        <input
          ref={input}
          type="file"
          multiple={multiple}
          accept={accept.join(",")}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            if (e.target.files?.length) add([...e.target.files]);
            e.target.value = "";
          }}
        />
      </motion.div>

      <AnimatePresence initial={false}>
        {items.length > 0 && (
          <motion.ul
            key="list"
            initial={still ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={still ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={still ? { duration: 0 } : SOFT}
            aria-label="Uploaded files"
            className="mt-3 overflow-hidden pt-1"
          >
            <AnimatePresence initial={false}>
              {items.map((it) => (
                <FileRow key={it.id} item={it} still={still} upload={upload} onDone={finish} onError={fail} onRemove={remove} />
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
});
