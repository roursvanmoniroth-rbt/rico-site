import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronDown, Phone } from "lucide-react";
import { OrderPanel } from "@/components/public/OrderPanel";
import { DetailPictures } from "@/components/public/DetailPictures";
import { PhotoViewer } from "@/components/public/PhotoViewer";
import { ProductGrid } from "@/components/public/ProductCard";
import { ShareButton } from "@/components/ShareDialog";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { findColourCode, getPublicProduct, searchPublic } from "@/lib/catalog";
import { formatPrice, imageUrl, productUrl, sortSizes, telegramLink } from "@/lib/format";
import { pick } from "@/lib/i18n/pick";
import type { BelowBlock, InfoBlock } from "@/lib/layout";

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
  if (!p) {
    // A colour's own code opens its style on that colour
    const hit = await findColourCode(decodeURIComponent(code));
    if (hit) redirect(`/products/${encodeURIComponent(hit.code)}?colour=${hit.colour_id}`);
    notFound();
  }

  const colourId = (typeof sp.colour === "string" && p.colours.some((c) => c.id === sp.colour) ? sp.colour : p.colours[0]?.id) ?? null;
  const colour = p.colours.find((c) => c.id === colourId);
  const itemCode = colour?.code || p.code;
  const photos = (() => {
    const forColour = p.images.filter((i) => i.colour_id === colourId);
    const general = p.images.filter((i) => !i.colour_id);
    const list = [...forColour, ...general];
    return list.length ? list : p.images;
  })();
  // Close-ups get their own section, large and uncropped. The main photo always stays in the gallery.
  const closeUps = s.layout.below.some((b) => b.id === "pictures" && b.on)
    ? photos.filter((i) => (i.type === "detail" || i.type === "fabric") && i.id !== p.images[0]?.id) : [];
  const images = closeUps.length < photos.length ? photos.filter((i) => !closeUps.includes(i)) : p.images.slice(0, 1);
  const variants = p.variants.filter((v) => v.colour_id === colourId);
  const sizes = sortSizes(p.sizes)
    .filter((sz) => variants.some((v) => v.size_id === sz.id))
    .map((sz) => ({ id: sz.id, label: sz.label, ok: variants.some((v) => v.size_id === sz.id && v.in_stock) }));
  const available = sizes.filter((sz) => sz.ok).map((sz) => sz.label);
  const name = pick(locale, p.name_en, p.name_km);
  const category = pick(locale, p.category.name_en, p.category.name_km);
  const price = formatPrice(p.price, s.currency_symbol);
  const url = productUrl(p.code, colourId);
  const colourName = colour ? pick(locale, colour.name_en, colour.name_km) : undefined;
  const phone = s.contact_phone.split(/[\/,;]/)[0].replace(/[^\d+]/g, "");
  const address = pick(locale, s.contact_address_en, s.contact_address_km);
  const lines = (en: string, km: string) => pick(locale, en, km).split("\n").map((x) => x.trim()).filter(Boolean);
  const features = lines(p.features_en, p.features_km);
  const related = (await searchPublic({ category: p.category.id, limit: 5 })).rows.filter((r) => r.id !== p.id).slice(0, 4);

  const text = (title: string, en: string, km: string) => {
    const l = lines(en, km);
    return l.length > 0 && <Detail title={title}>{l.map((x) => <p key={x}>{x}</p>)}</Detail>;
  };
  const info: Record<InfoBlock, React.ReactNode> = {
    description: (p.description_en || p.description_km || features.length > 0) && (
      <Detail title={t.description} open>
        {(p.description_en || p.description_km) && <p className="whitespace-pre-line">{pick(locale, p.description_en, p.description_km)}</p>}
        {features.length > 0 && <ul className="mt-4 list-disc space-y-1.5 pl-5 marker:text-gold">{features.map((x) => <li key={x}>{x}</li>)}</ul>}
      </Detail>
    ),
    fabric: text(t.fabric, p.fabric_en, p.fabric_km),
    fit: text(t.sizeFit, p.fit_en, p.fit_km),
    care: text(t.care, p.care_en, p.care_km),
    visit: address && (
      <Detail title={t.visitShop}>
        <p className="whitespace-pre-line">{address}</p>
        {s.store_hours && <p>{s.store_hours}</p>}
      </Detail>
    ),
  };
  const below: Record<BelowBlock, React.ReactNode> = {
    pictures: closeUps.length > 0 && (
      <section className="pt-16 lg:pt-24">
        <h2 className="mb-6 px-4 font-display text-4xl sm:px-6 lg:px-10 lg:text-5xl">{t.detailPictures}</h2>
        <DetailPictures key={colourId} photos={closeUps.map((i) => ({ id: i.id, full: imageUrl(i.path)!, text: pick(locale, i.caption_en, i.caption_km) }))} alt={name} t={t} />
      </section>
    ),
    related: related.length > 0 && (
      <section className="pt-16 lg:pt-24">
        <h2 className="mb-6 px-4 font-display text-4xl sm:px-6 lg:px-10 lg:text-5xl">{t.youMayLike}</h2>
        <ProductGrid rows={related} layout={s.layout} t={t} locale={locale} currency={s.currency_symbol} />
      </section>
    ),
  };

  return (
    <>
      <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <PhotoViewer key={colourId} photos={images.map((i) => ({ id: i.id, full: imageUrl(i.path)! }))} alt={name} code={p.code} t={t} />
        <div className="px-4 py-8 sm:px-6 lg:px-12 lg:py-12 xl:px-16">
          <div>
            <nav className="flex flex-wrap gap-2 text-sm text-ink-400" aria-label="Breadcrumb">
              <Link href="/products" className="underline underline-offset-4 hover:text-gold">{t.menCollection}</Link>
              <span aria-hidden>/</span>
              <Link href={`/products?category=${p.category.slug}`} className="underline underline-offset-4 hover:text-gold">{category}</Link>
            </nav>
            <div className="mt-3 flex items-start justify-between gap-6">
              <h1 className="font-display text-4xl leading-tight lg:text-[44px]">{name}</h1>
              {price && <p className="shrink-0 pt-2 text-2xl font-semibold">{price}</p>}
            </div>
            {!price && <p className="mt-2 text-[15px] text-ink-400">{t.priceOnRequest}</p>}
            <p className="mt-2 text-sm text-ink-400">{t.productRef} {itemCode}{itemCode !== p.code && <span className="ml-2 text-ink-300">({p.code})</span>}</p>

            {p.colours.length > 0 && (
              <div className="mt-8">
                <p className="mb-3 text-[15px]">{t.colour} <strong className="ml-2">{colourName}</strong></p>
                <div className="flex flex-wrap gap-2">
                  {p.colours.map((c) => {
                    const thumb = p.images.find((i) => i.colour_id === c.id)?.thumb;
                    const label = pick(locale, c.name_en, c.name_km);
                    return (
                      <Link key={c.id} href={`/products/${p.code}?colour=${c.id}`} scroll={false} title={label} aria-label={label} aria-current={c.id === colourId ? "true" : undefined}
                        className={`block h-16 w-14 border p-1 ${c.id === colourId ? "border-gold-800 ring-1 ring-gold-800" : "border-neutral-300 hover:border-gold"}`}>
                        {thumb
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={imageUrl(thumb)!} alt="" className="h-full w-full object-cover" />
                          : <span className="block h-full w-full" style={{ background: c.hex }} />}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-8">
              <OrderPanel key={colourId} t={t} sizes={sizes}
                item={colour ? {
                  code: p.code, colour_id: colour.id, name_en: p.name_en, name_km: p.name_km, colour_en: colour.name_en, colour_km: colour.name_km,
                  price: p.price, thumb: images[0] ? imageUrl(images[0].thumb) : null,
                } : null}
                canOrderWeb={s.order_web && p.has_price}
                telegram={s.order_telegram ? telegramLink(s.telegram_username) : null}
                message={`${t.orderOn}: ${name}\n${t.code}: ${itemCode}${colourName ? `\n${t.colour}: ${colourName}` : ""}`} url={url} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
              {phone && <a href={`tel:${phone}`} className="inline-flex min-h-11 items-center gap-2 text-[15px] underline underline-offset-4 hover:text-gold"><Phone className="h-5 w-5" strokeWidth={1.5} /> {t.callUs} {s.contact_phone}</a>}
              <ShareButton t={t} variant="link" data={{
                code: itemCode, name, url, imageUrl: images[0] ? imageUrl(images[0].path) : null,
                colour: colourName, sizes: available, price,
                contact: [s.contact_phone, s.telegram_username && `Telegram: ${s.telegram_username}`].filter(Boolean).join(" · "),
              }} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-400">{t.availabilityNote}</p>

            <div className="mt-8 border-b border-neutral-200">
              {s.layout.info.filter((b) => b.on).map((b) => <Fragment key={b.id}>{info[b.id]}</Fragment>)}
            </div>
          </div>
        </div>
      </div>

      {s.layout.below.filter((b) => b.on).map((b) => <Fragment key={b.id}>{below[b.id]}</Fragment>)}
    </>
  );
}

function Detail({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group border-t border-neutral-200">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-lg [&::-webkit-details-marker]:hidden">
        {title} <ChevronDown className="h-5 w-5 transition-transform group-open:rotate-180" strokeWidth={1.5} />
      </summary>
      <div className="pb-6 text-[15px] leading-7 text-ink-600">{children}</div>
    </details>
  );
}
