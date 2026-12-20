import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ContactButtons } from "@/components/public/ContactButtons";
import { ProductGallery } from "@/components/public/ProductGallery";
import { ShareButton } from "@/components/ShareDialog";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { getPublicProduct } from "@/lib/catalog";
import { formatPrice, imageUrl, productUrl } from "@/lib/format";
import { pick } from "@/lib/i18n/pick";

type Params = Promise<{ code: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

// Rich previews for Telegram / Messenger / Facebook (Open Graph)
export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SP }): Promise<Metadata> {
  const { code } = await params;
  const sp = await searchParams;
  const p = await getPublicProduct(decodeURIComponent(code));
  if (!p) return { title: "Product not found" };
  const s = await getPublicSettings();
  const colourId = typeof sp.colour === "string" ? sp.colour : undefined;
  const img = p.images.find((i) => i.colour_id === colourId) ?? p.images[0];
  const price = formatPrice(p.price, s.currency_symbol);
  const title = `${p.name_en} · ${p.code}`;
  const description = [price, p.sizes.map((x) => x.label).join(" / "), p.description_en].filter(Boolean).join(" — ").slice(0, 200);
  return {
    title,
    description,
    openGraph: { title, description, type: "website", url: productUrl(p.code, colourId), images: img ? [{ url: imageUrl(img.path)! }] : [] },
    twitter: { card: "summary_large_image", title, description, images: img ? [imageUrl(img.path)!] : [] },
  };
}

export default async function ProductPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { code } = await params;
  const sp = await searchParams;
  const [p, { t, locale }, s] = await Promise.all([getPublicProduct(decodeURIComponent(code)), getDict(), getPublicSettings()]);
  if (!p) notFound();

  const colourId = (typeof sp.colour === "string" && p.colours.some((c) => c.id === sp.colour) ? sp.colour : p.colours[0]?.id) ?? null;
  const colour = p.colours.find((c) => c.id === colourId);
  const images = (() => {
    const forColour = p.images.filter((i) => i.colour_id === colourId);
    const general = p.images.filter((i) => !i.colour_id);
    const list = [...forColour, ...general];
    return list.length ? list : p.images;
  })();
  const inStock = (sizeId: string) => p.variants.some((v) => v.size_id === sizeId && v.colour_id === colourId && v.in_stock);
  const sizesForColour = p.sizes.filter((sz) => p.variants.some((v) => v.size_id === sz.id && v.colour_id === colourId));
  const available = sizesForColour.filter((sz) => inStock(sz.id)).map((sz) => sz.label);
  const name = pick(locale, p.name_en, p.name_km);
  const price = formatPrice(p.price, s.currency_symbol);
  const url = productUrl(p.code, colourId);
  const colourName = colour ? pick(locale, colour.name_en, colour.name_km) : undefined;
  const ask = `${t.askAboutProduct}: ${p.code} ${p.name_en}${colour ? ` (${colour.name_en})` : ""}\n${url}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <Link href={`/products?category=${p.category.slug}`} className="mb-6 inline-flex items-center gap-1 text-sm text-ink-400 hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> {pick(locale, p.category.name_en, p.category.name_km)}
      </Link>
      <div className="grid gap-10 md:grid-cols-2">
        <ProductGallery images={images.map((i) => ({ id: i.id, full: imageUrl(i.path)!, thumb: imageUrl(i.thumb)! }))} alt={name} code={p.code} />
        <div>
          <p className="text-xs tracking-[0.3em] text-ink-400">{p.code}</p>
          <h1 className="mt-2 font-display text-4xl leading-tight text-ink">{name}</h1>
          <p className="mt-4 text-2xl">{price ?? <span className="text-base text-ink-400">{t.priceOnRequest}</span>}</p>

          {p.colours.length > 0 && (
            <div className="mt-8">
              <p className="mb-2 text-xs uppercase tracking-widest text-ink-400">{t.colour}: <span className="text-ink">{colourName}</span></p>
              <div className="flex flex-wrap gap-2">
                {p.colours.map((c) => (
                  <Link key={c.id} href={`/products/${p.code}?colour=${c.id}`} scroll={false}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${c.id === colourId ? "border-ink" : "border-neutral-300 hover:border-ink"}`}>
                    <span className="h-4 w-4 rounded-full border border-neutral-300" style={{ background: c.hex }} />
                    {pick(locale, c.name_en, c.name_km)}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {sizesForColour.length > 0 && (
            <div className="mt-6">
              <p className="mb-2 text-xs uppercase tracking-widest text-ink-400">{t.availableSizes}</p>
              <div className="flex flex-wrap gap-2">
                {sizesForColour.map((sz) => {
                  const ok = inStock(sz.id);
                  return (
                    <span key={sz.id} title={ok ? t.inStock : t.outOfStock}
                      className={`min-w-[48px] rounded border px-3 py-2 text-center text-sm ${ok ? "border-ink text-ink" : "border-neutral-200 text-ink-300 line-through"}`}>
                      {sz.label}
                    </span>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-ink-400">{t.availabilityNote}</p>
            </div>
          )}

          <div className="mt-8 space-y-3">
            <p className="text-sm font-medium">{t.askAboutProduct}</p>
            <ContactButtons s={s} t={t} message={ask} locale={locale} />
            <ShareButton t={t} variant="full" data={{
              code: p.code, name, url, imageUrl: images[0] ? imageUrl(images[0].path) : null,
              colour: colourName, sizes: available, price,
              contact: [s.contact_phone, s.telegram_username && `Telegram: ${s.telegram_username}`].filter(Boolean).join(" · "),
            }} />
          </div>

          {(p.description_en || p.description_km) && (
            <div className="mt-10 border-t border-ivory-200 pt-6">
              <p className="mb-2 text-xs uppercase tracking-widest text-ink-400">{t.description}</p>
              <p className="whitespace-pre-line text-sm leading-7 text-ink-600">{pick(locale, p.description_en, p.description_km)}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
