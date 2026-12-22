import Link from "next/link";
import { ProductImage } from "@/components/ProductImage";
import { formatPrice, sortSizes } from "@/lib/format";
import { pick } from "@/lib/i18n/pick";
import type { Dict, Locale } from "@/lib/i18n/dict";
import type { SearchRow } from "@/lib/types";

/** Edge-to-edge tiles separated by hairlines. */
export const PRODUCT_GRID = "grid grid-cols-2 gap-px border-y border-neutral-200 bg-neutral-200 md:grid-cols-3 xl:grid-cols-4";

export function ProductCard({ p, t, locale, currency, colourId }: { p: SearchRow; t: Dict; locale: Locale; currency: string; colourId?: string }) {
  const name = pick(locale, p.name_en, p.name_km);
  const price = formatPrice(p.price, currency);
  const available = sortSizes(p.sizes.filter((s) => s.in_stock));
  return (
    <Link href={`/products/${p.code}${colourId ? `?colour=${colourId}` : ""}`} className="group block bg-white focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">
      <div className="relative aspect-square overflow-hidden bg-tile">
        <ProductImage path={p.image_path ?? p.thumb_path} alt={name} code={p.code} className="!bg-tile transition-transform duration-500 group-hover:scale-[1.03]" />
        {p.is_new_arrival && <span className="absolute left-3 top-3 bg-gold px-2 py-1 text-[11px] font-medium text-white">{t.navNew}</span>}
      </div>
      <div className="space-y-1.5 p-3 pb-6 sm:p-4 sm:pb-8">
        <p className="text-[15px] font-semibold">{price ?? <span className="font-normal text-ink-400">{t.priceOnRequest}</span>}</p>
        <p className="line-clamp-2 text-[15px] leading-snug group-hover:underline">{name}</p>
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {p.colours.slice(0, 6).map((c) => (
            <span key={c.id} title={pick(locale, c.name_en, c.name_km)} className="h-4 w-4 border border-neutral-300" style={{ background: c.hex }} />
          ))}
          {p.colours.length > 6 && <span className="text-xs text-ink-400">+{p.colours.length - 6}</span>}
        </div>
        <p className="text-xs text-ink-400">{available.length ? available.map((s) => s.label).join("  ") : t.outOfStock}</p>
      </div>
    </Link>
  );
}

/** Fills the last row with blank tiles so the grey grid lines don't show as a block. */
export function GridFill({ count }: { count: number }) {
  const blank = (per: number) => (per - (count % per)) % per;
  const [two, three, four] = [blank(2), blank(3), blank(4)];
  return Array.from({ length: Math.max(two, three, four) }, (_, i) => (
    <div key={i} aria-hidden className={`bg-white ${i < two ? "block" : "hidden"} ${i < three ? "md:block" : "md:hidden"} ${i < four ? "xl:block" : "xl:hidden"}`} />
  ));
}
