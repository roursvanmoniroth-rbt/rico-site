"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Panel that slides over the page. Uses <dialog>, so Escape and keyboard focus work. */
export function Drawer({ open, onClose, title, closeLabel, side = "left", children, footer }: {
  open: boolean; onClose: () => void; title: string; closeLabel: string; side?: "left" | "right"; children: React.ReactNode; footer?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}
      className={`m-0 h-dvh max-h-none w-full max-w-md bg-white p-0 text-ink backdrop:bg-black/40 ${side === "right" ? "ml-auto" : ""}`}>
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-200 px-5">
          <p className="font-display text-2xl">{title}</p>
          <button type="button" onClick={onClose} className="-mr-2 flex h-11 w-11 items-center justify-center" aria-label={closeLabel}><X className="h-6 w-6" strokeWidth={1.5} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="shrink-0 border-t border-neutral-200 p-5">{footer}</div>}
      </div>
    </dialog>
  );
}
