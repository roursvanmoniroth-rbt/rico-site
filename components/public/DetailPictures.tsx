"use client";
import { useState } from "react";
import { PhotoZoom } from "@/components/public/PhotoZoom";
import type { Dict } from "@/lib/i18n/dict";

/** Close-up pictures of an item with their descriptions, shown whole so any text on them stays readable. Tap to enlarge. */
export function DetailPictures({ photos, alt, t }: { photos: { id: string; full: string; text: string }[]; alt: string; t: Dict }) {
  const [zoom, setZoom] = useState<string | null>(null);
  return (
    <>
      <div className={photos.length === 1 ? "mx-auto max-w-4xl" : "grid items-start gap-3 md:grid-cols-2 md:px-6 lg:gap-5 lg:px-10"}>
        {photos.map((p, i) => (
          <figure key={p.id}>
            <button type="button" onClick={() => setZoom(p.full)} aria-label={`${t.zoomPhoto} ${i + 1}`} className="block w-full cursor-zoom-in bg-tile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.full} alt={`${alt}, ${t.photo} ${i + 1}`} loading="lazy" className="h-auto w-full" />
            </button>
            {p.text && <figcaption className="whitespace-pre-line px-4 pb-6 pt-4 text-[15px] leading-7 text-ink-600 md:px-0">{p.text}</figcaption>}
          </figure>
        ))}
      </div>
      <PhotoZoom src={zoom} alt={alt} t={t} onClose={() => setZoom(null)} />
    </>
  );
}
