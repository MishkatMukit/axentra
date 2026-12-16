"use client";

import { type Application, JOB_STATUSES, type JobStatus } from "@axentra/contracts";
import { LayoutGroup, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useBoard, useMoveApplication } from "@/features/applications/api";
import { STATUS_LABEL, STATUS_TONE } from "@/features/applications/labels";
import { ViewSwitch } from "@/features/applications/view-switch";

const DRAG_TYPE = "application/x-axentra-application";

function Card({ app, onMove }: { app: Application; onMove: (status: JobStatus) => void }) {
  return (
    // Motion owns onDragStart on motion.* elements, so native drag-and-drop lives on the inner div
    <motion.li layout layoutId={app.id} transition={{ duration: 0.2, ease: "easeOut" }}>
      <div
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(DRAG_TYPE, app.id);
          e.dataTransfer.effectAllowed = "move";
        }}
        className="cursor-grab rounded-md border border-border bg-surface p-3 active:cursor-grabbing"
      >
        <p className="text-[13px] font-medium">{app.companyName}</p>
        <p className="text-[13px] text-text-muted">{app.position}</p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[12px] tabular-nums text-text-muted">{app.appliedDate}</span>
          {/* Keyboard and screen-reader path for moving a card (frontend-design.md section 7) */}
          <select
            aria-label={`Move ${app.companyName} to`}
            value=""
            onChange={(e) => onMove(e.target.value as JobStatus)}
            className="h-7 max-w-28 rounded-sm border border-border bg-surface px-1 text-[12px] focus-visible:outline-2 focus-visible:outline-ink-950"
          >
            <option value="" disabled>
              Move to…
            </option>
            {JOB_STATUSES.filter((s) => s !== app.status).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      </div>
    </motion.li>
  );
}

export default function BoardPage() {
  const board = useBoard();
  const move = useMoveApplication();
  const [over, setOver] = useState<JobStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const moveTo = (app: Application, status: JobStatus) => {
    if (app.status === status) return;
    move.mutate(
      { id: app.id, status },
      {
        onSuccess: () => setNotice(`${app.companyName} moved to ${STATUS_LABEL[status]}.`),
        onError: (err) => setNotice(`Couldn't move ${app.companyName}: ${err.message}. It is back in ${STATUS_LABEL[app.status]}.`),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold">Applications</h1>
        <ViewSwitch />
      </div>

      <p role="status" aria-live="polite" className="min-h-5 text-[13px] text-text-muted">
        {notice}
      </p>

      {board.isPending ? (
        <div role="status" aria-label="Loading board" className="flex gap-3 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-72 w-60 shrink-0 animate-pulse rounded-lg bg-border/60" />
          ))}
        </div>
      ) : board.isError ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
          <p className="text-[15px]">Could not load the board: {board.error.message}</p>
          <Button variant="secondary" onClick={() => board.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <LayoutGroup>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {JOB_STATUSES.map((status) => {
              const cards = board.data.filter((a) => a.status === status);
              return (
                <section
                  key={status}
                  aria-label={`${STATUS_LABEL[status]}, ${cards.length} applications`}
                  onDragOver={(e) => {
                    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                    e.preventDefault();
                    setOver(status);
                  }}
                  onDragLeave={() => setOver((s) => (s === status ? null : s))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setOver(null);
                    const app = board.data.find((a) => a.id === e.dataTransfer.getData(DRAG_TYPE));
                    if (app) moveTo(app, status);
                  }}
                  className={`flex w-60 shrink-0 flex-col gap-2 rounded-lg border p-2 transition-colors ${
                    over === status ? "border-ink-950 bg-surface" : "border-border bg-surface-muted"
                  }`}
                >
                  <h2 className="flex items-center justify-between px-1 pt-1">
                    <span className={`rounded-sm px-2 py-0.5 text-[12px] font-medium ${STATUS_TONE[status]}`}>
                      {STATUS_LABEL[status]}
                    </span>
                    <span className="text-[12px] tabular-nums text-text-muted">{cards.length}</span>
                  </h2>
                  <ul className="flex min-h-16 flex-col gap-2">
                    {cards.map((app) => (
                      <Card key={app.id} app={app} onMove={(s) => moveTo(app, s)} />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </LayoutGroup>
      )}
    </div>
  );
}
