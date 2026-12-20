import Link from "next/link";
import { ProductImage } from "@/components/ProductImage";
import { ShareButton } from "@/components/ShareDialog";
import { Badge } from "@/components/ui/card";
import { formatPrice, imageUrl, productUrl } from "@/lib/format";
import { pick } from "@/lib/i18n/pick";
import type { Dict, Locale } from "@/lib/i18n/dict";
import type { SearchRow } from "@/lib/types";

export function StaffProductCard({ p, t, locale, currency, colourId, contact, showPublicPrice }: {
  p: SearchRow; t: Dict; locale: Locale; currency: string; colourId?: string; contact: string; showPublicPrice: boolean;
}) {
  const name = pick(locale, p.name_en, p.name_km);
  const colour = colourId ? p.colours.find((c) => c.id === colourId) : undefined;
  const sizesIn = p.sizes.filter((s) => (s.qty ?? 0) > 0);
  const total = p.total_stock ?? 0;
  const tone = total === 0 ? "red" : total < 5 ? "amber" : "green";
  const statusLabel = total === 0 ? t.outOfStock : total < 5 ? t.lowStock : t.inStock;
  const price = formatPrice(p.price, currency);

  return (
    <div className="group flex flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white">
      <Link href={`/staff/products/${p.id}${colourId ? `?colour=${colourId}` : ""}`} className="relative block aspect-[4/5] bg-neutral-100">
        <ProductImage path={p.thumb_path} alt={name} code={p.code} />
        <span className="absolute left-2 top-2"><Badge tone={tone}>{statusLabel}</Badge></span>
        {p.status && p.status !== "active" && <span className="absolute right-2 top-2"><Badge tone="neutral">{p.status}</Badge></span>}
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-mono text-xs font-semibold tracking-wide">{p.code}</p>
          <p className="text-sm font-semibold">{price}</p>
        </div>
        <Link href={`/staff/products/${p.id}`} className="line-clamp-2 text-sm leading-snug hover:underline">{name}</Link>
        <div className="flex flex-wrap items-center gap-1">
          {(colour ? [colour] : p.colours).slice(0, 8).map((c) => (
            <span key={c.id} title={c.name_en} className="h-3.5 w-3.5 rounded-full border border-neutral-300" style={{ background: c.hex }} />
          ))}
          {colour && <span className="text-xs text-ink-400">{pick(locale, colour.name_en, colour.name_km)}</span>}
        </div>
        <div className="flex flex-wrap gap-1">
          {p.sizes.map((s) => (
            <span key={s.id} title={`${s.qty ?? 0}`}
              className={`rounded px-1.5 py-0.5 text-[11px] ${(s.qty ?? 0) > 0 ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-400 line-through"}`}>
              {s.label}{(s.qty ?? 0) > 0 ? <span className="ml-0.5 opacity-60">{s.qty}</span> : null}
            </span>
          ))}
        </div>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="text-xs text-ink-400">{t.totalStock}: <strong className="text-ink">{total}</strong></span>
          <ShareButton t={t} data={{
            code: p.code,
            name: p.name_en,
            url: productUrl(p.code, colourId),
            imageUrl: imageUrl(p.image_path),
            colour: colour?.name_en,
            sizes: sizesIn.map((s) => s.label),
            price: showPublicPrice ? price : null,
            contact,
          }} />
        </div>
      </div>
    </div>
  );
}
