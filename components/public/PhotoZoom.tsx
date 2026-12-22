"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Dict } from "@/lib/i18n/dict";

/** Full-screen photo at double size. Open while src is set. */
export function PhotoZoom({ src, alt, t, onClose }: { src: string | null; alt: string; t: Dict; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pan = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!src) return;
    dialog.current?.showModal();
    const el = pan.current;
    if (el) el.scrollTo((el.scrollWidth - el.clientWidth) / 2, (el.scrollHeight - el.clientHeight) / 2);
  }, [src]);

  return (
    <dialog ref={dialog} onClose={onClose} aria-label={alt} className="m-0 h-dvh max-h-none w-screen max-w-none bg-white p-0">
      {src && (
        <>
          <div ref={pan} className="h-full w-full overflow-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} onClick={() => dialog.current?.close()} className="w-[200vw] max-w-none cursor-zoom-out sm:w-[150vw]" />
          </div>
          <button type="button" onClick={() => dialog.current?.close()} aria-label={t.close} className="fixed right-4 top-4 flex h-12 w-12 items-center justify-center bg-white shadow"><X className="h-6 w-6" strokeWidth={1.5} /></button>
        </>
      )}
    </dialog>
  );
}
