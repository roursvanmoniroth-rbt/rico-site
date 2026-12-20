import Link from "next/link";
import { ProductImage } from "@/components/ProductImage";
import { formatPrice } from "@/lib/format";
import { pick } from "@/lib/i18n/pick";
import type { Dict, Locale } from "@/lib/i18n/dict";
import type { SearchRow } from "@/lib/types";

export function ProductCard({ p, t, locale, currency, colourId }: { p: SearchRow; t: Dict; locale: Locale; currency: string; colourId?: string }) {
  const name = pick(locale, p.name_en, p.name_km);
  const price = formatPrice(p.price, currency);
  const available = p.sizes.filter((s) => s.in_stock);
  return (
    <Link href={`/products/${p.code}${colourId ? `?colour=${colourId}` : ""}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden bg-white ring-1 ring-ivory-200">
        <ProductImage path={p.thumb_path} alt={name} code={p.code} className="transition-transform duration-500 group-hover:scale-[1.03]" />
        {p.is_new_arrival && (
          <span className="absolute left-2 top-2 bg-white/90 px-2 py-0.5 text-[10px] uppercase tracking-widest text-gold-600">{t.navNew}</span>
        )}
      </div>
      <div className="mt-3 space-y-1">
        <p className="text-[11px] tracking-widest text-ink-400">{p.code}</p>
        <p className="line-clamp-2 text-sm text-ink">{name}</p>
        <div className="flex items-center gap-1">
          {p.colours.slice(0, 6).map((c) => (
            <span key={c.id} title={pick(locale, c.name_en, c.name_km)} className="h-3 w-3 rounded-full border border-neutral-300" style={{ background: c.hex }} />
          ))}
        </div>
        <p className="text-sm font-medium">{price ?? <span className="text-ink-400">{t.priceOnRequest}</span>}</p>
        {available.length > 0 ? (
          <p className="text-xs text-ink-400">{available.map((s) => s.label).join(" · ")}</p>
        ) : (
          <p className="text-xs text-ink-300">{t.outOfStock}</p>
        )}
      </div>
    </Link>
  );
}
