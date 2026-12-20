"use client";
import { useState } from "react";
import { Shirt } from "lucide-react";

export function ProductGallery({ images, alt, code }: { images: { id: string; full: string; thumb: string }[]; alt: string; code: string }) {
  const [i, setI] = useState(0);
  const cur = images[Math.min(i, images.length - 1)];
  if (!cur) {
    return (
      <div className="flex aspect-[4/5] flex-col items-center justify-center gap-2 bg-ivory-100 text-ink-300">
        <Shirt className="h-16 w-16" strokeWidth={1} />
        <span className="text-xs tracking-widest">{code}</span>
      </div>
    );
  }
  return (
    <div>
      <div className="aspect-[4/5] overflow-hidden bg-ivory-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cur.full} alt={alt} className="h-full w-full object-cover" />
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-none">
          {images.map((im, k) => (
            <button key={im.id} onClick={() => setI(k)} className={`h-20 w-16 shrink-0 overflow-hidden border ${k === i ? "border-ink" : "border-transparent"}`} aria-label={`Photo ${k + 1}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
