import { Shirt } from "lucide-react";
import { imageUrl } from "@/lib/format";

/** Lazy-loaded product thumbnail with a neat placeholder when no photo exists yet. */
export function ProductImage({ path, alt, code, className = "" }: { path: string | null; alt: string; code?: string; className?: string }) {
  const src = imageUrl(path);
  if (!src) {
    return (
      <div className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-ivory-100 text-ink-300 ${className}`}>
        <Shirt className="h-10 w-10" strokeWidth={1} />
        {code && <span className="text-[11px] tracking-widest">{code}</span>}
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={`h-full w-full bg-white object-contain ${className}`} />;
}
