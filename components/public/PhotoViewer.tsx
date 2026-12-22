"use client";
import { useRef, useState } from "react";
import { Expand, Shirt } from "lucide-react";
import { PhotoZoom } from "@/components/public/PhotoZoom";
import type { Dict } from "@/lib/i18n/dict";

interface Photo { id: string; full: string }

/**
 * Item page photos: swipe on phones, all photos side by side on computers.
 * A tap opens the photo at double size, so stitching and fabric can be seen from a single photo.
 */
export function PhotoViewer({ photos, alt, code, t }: { photos: Photo[]; alt: string; code: string; t: Dict }) {
  const [current, setCurrent] = useState(0);
  const [zoom, setZoom] = useState<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);

  if (!photos.length) {
    return (
      <div className="flex aspect-square flex-col items-center justify-center gap-2 bg-tile text-ink-400">
        <Shirt className="h-16 w-16" strokeWidth={1} />
        <span className="text-sm">{code}</span>
      </div>
    );
  }
  return (
    <div className={photos.length === 1 ? "lg:sticky lg:top-28 lg:self-start" : ""}>
      <div ref={strip} onScroll={(e) => setCurrent(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className={`flex snap-x snap-mandatory overflow-x-auto scrollbar-none lg:grid lg:gap-px lg:overflow-visible ${photos.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {photos.map((p, i) => (
          <button key={p.id} type="button" onClick={() => setZoom(i)} aria-label={`${t.zoomPhoto} ${i + 1}`}
            className="group relative w-full shrink-0 cursor-zoom-in snap-center bg-tile">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.full} alt={i === 0 ? alt : `${alt}, ${t.photo} ${i + 1}`} loading={i === 0 ? "eager" : "lazy"}
              className={`mx-auto w-full object-contain ${photos.length > 1 ? "aspect-square" : "lg:max-h-[calc(100vh-7rem)]"}`} />
            <span className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center bg-white/90 text-ink group-hover:bg-white"><Expand className="h-5 w-5" strokeWidth={1.5} /></span>
          </button>
        ))}
      </div>
      {photos.length > 1 && (
        <div className="flex justify-center gap-1 py-2 lg:hidden">
          {photos.map((p, i) => (
            <button key={p.id} type="button" aria-label={`${t.photo} ${i + 1}`} aria-current={i === current} className="p-2"
              onClick={() => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" })}>
              <span className={`block h-2 w-2 ${i === current ? "bg-gold" : "bg-neutral-300"}`} />
            </button>
          ))}
        </div>
      )}
      <PhotoZoom src={zoom === null ? null : photos[zoom].full} alt={alt} t={t} onClose={() => setZoom(null)} />
    </div>
  );
}
