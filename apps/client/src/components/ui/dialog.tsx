"use client";

import { X } from "lucide-react";
import { createContext, type ReactNode, type RefObject, useContext, useEffect, useId, useRef } from "react";

type Props = { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean };

const DialogContainerContext = createContext<RefObject<HTMLDialogElement | null> | null>(null);

export const useDialogContainer = () => useContext(DialogContainerContext);

// Native <dialog> with showModal(): focus trap, Esc to close and an inert background come from the browser
export function Dialog({ open, onClose, title, children, wide }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className={`m-auto w-[calc(100%-2rem)] rounded-lg border border-border bg-surface p-0 text-text backdrop:bg-ink-950/40 ${wide ? "max-w-3xl" : "max-w-lg"}`}
    >
      {open && (
        <DialogContainerContext.Provider value={ref}>
          <div className="flex max-h-[85dvh] flex-col">
            <header className="flex items-center justify-between border-b border-border px-5 py-3">
              <h2 id={titleId} className="font-display text-lg font-semibold">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-md p-1 text-text-muted hover:bg-surface-muted hover:text-text focus-visible:outline-2 focus-visible:outline-ink-950"
              >
                <X aria-hidden className="size-4" />
              </button>
            </header>
            <div className="overflow-y-auto px-5 py-4">{children}</div>
          </div>
        </DialogContainerContext.Provider>
      )}
    </dialog>
  );
}
