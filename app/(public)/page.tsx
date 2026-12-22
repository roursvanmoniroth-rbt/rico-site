import { Fragment } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductGrid } from "@/components/public/ProductCard";
import { ProductImage } from "@/components/ProductImage";
import { ContactButtons } from "@/components/public/ContactButtons";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { getBranches, getPublicProduct, getShopCategories, searchPublic } from "@/lib/catalog";
import { pick } from "@/lib/i18n/pick";
import type { HomeBlock } from "@/lib/layout";
import type { SearchRow } from "@/lib/types";

export default async function HomePage() {
  const [{ t, locale }, s, categories, newest, featured, best, branches] = await Promise.all([
    getDict(),
    getPublicSettings(),
    getShopCategories(),
    searchPublic({ flag: "new", limit: 8 }),
    searchPublic({ flag: "featured", limit: 4 }),
    searchPublic({ flag: "best", limit: 8 }),
    getBranches(),
  ]);
  const covers = await Promise.all(categories.map(async (c) => (await searchPublic({ category: c.id, limit: 1 })).rows[0]?.image_path ?? null));
  const layout = s.layout;
  const chosen = layout.bannerCode && !layout.bannerPath ? await getPublicProduct(layout.bannerCode) : null;
  const newestWithPhoto = [...newest.rows, ...featured.rows, ...best.rows].find((p) => p.image_path);
  const banner = layout.bannerPath
    ? { path: layout.bannerPath, href: "/products", alt: "" }
    : chosen?.images[0]
      ? { path: chosen.images[0].path, href: `/products/${chosen.code}`, alt: pick(locale, chosen.name_en, chosen.name_km) }
      : newestWithPhoto
        ? { path: newestWithPhoto.image_path, href: `/products/${newestWithPhoto.code}`, alt: pick(locale, newestWithPhoto.name_en, newestWithPhoto.name_km) }
        : null;
  const onLeft = layout.bannerSide === "left";

  // A row with a single item looks unfinished, so it waits for a second one
  const section = (title: string, href: string, rows: SearchRow[]) => rows.length > 1 && (
    <section className="pt-16 lg:pt-24">
      <div className="mb-6 flex items-end justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <h2 className="font-display text-4xl lg:text-5xl">{title}</h2>
        <Link href={href} className="inline-flex shrink-0 items-center gap-2 pb-1 text-[15px] underline underline-offset-4 hover:text-gold">{t.viewAll} <ArrowRight className="h-4 w-4" /></Link>
      </div>
      <ProductGrid rows={rows} layout={layout} t={t} locale={locale} currency={s.currency_symbol} />
    </section>
  );

  const blocks: Record<HomeBlock, React.ReactNode> = {
    hero: (
      <section className={`grid bg-gold-800 text-white ${onLeft ? "lg:grid-cols-[min(43%,44rem)_minmax(0,1fr)]" : "lg:grid-cols-[minmax(0,1fr)_min(43%,44rem)]"}`}>
        {banner && (
          <Link href={banner.href} aria-label={banner.alt || t.shopNow} className={`relative block aspect-square overflow-hidden bg-tile ${onLeft ? "" : "lg:order-2"}`}>
            <ProductImage path={banner.path} alt={banner.alt} className="!object-cover" />
          </Link>
        )}
        <div className="flex flex-col justify-center px-6 py-14 sm:px-10 lg:px-16">
          <h1 className="max-w-xl font-display text-5xl leading-[1.05] lg:text-7xl">{(locale === "km" ? layout.titleKm : layout.titleEn) || t.heroTitle}</h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-white/85">{(locale === "km" ? layout.textKm : layout.textEn) || t.heroSubtitle}</p>
          <Link href="/products" className="mt-10 inline-flex h-14 w-fit items-center bg-white px-8 text-base font-medium text-gold-800 hover:bg-gold-100">{t.shopNow}</Link>
        </div>
      </section>
    ),
    new: section(t.newArrivals, "/products?flag=new", newest.rows),
    categories: categories.length > 1 && (
        <section className="px-4 pt-16 sm:px-6 lg:px-10 lg:pt-24">
          <h2 className="mb-6 font-display text-4xl lg:text-5xl">{t.shopByCategory}</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
            {categories.map((c, i) => (
              <Link key={c.id} href={`/products?category=${c.slug}`} className="group block">
                <div className="aspect-square overflow-hidden bg-tile"><ProductImage path={covers[i]} alt="" className="!bg-tile transition-transform duration-500 group-hover:scale-[1.03]" /></div>
                <p className="mt-3 flex items-center justify-between text-lg group-hover:text-gold">{pick(locale, c.name_en, c.name_km)} <ArrowRight className="h-5 w-5" strokeWidth={1.5} /></p>
              </Link>
            ))}
          </div>
        </section>
    ),
    featured: section(t.featured, "/products?flag=featured", featured.rows),
    best: section(t.bestSellers, "/products?flag=best", best.rows),
    contact: (
      <section id="contact" className="mt-16 scroll-mt-40 bg-tile lg:mt-24">
        <div className="grid gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:px-10 lg:py-20">
          <div>
            <h2 className="font-display text-4xl lg:text-5xl">{t.contactUs}</h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-600">{t.contactIntro}</p>
            <div className="mt-6"><ContactButtons s={s} t={t} locale={locale} /></div>
          </div>
          {branches.length > 0 && (
            <div>
              <h3 className="mb-4 text-lg font-semibold">{t.ourBranches}</h3>
              <ul className="space-y-5 text-[15px]">
                {branches.map((b) => (
                  <li key={b.id}>
                    <p className="font-medium">{pick(locale, b.name_en, b.name_km)}</p>
                    {b.address && <p className="text-ink-600">{b.address}</p>}
                    {b.phone && <a href={`tel:${b.phone}`} className="text-ink-600 underline underline-offset-4 hover:text-gold">{b.phone}</a>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    ),
  };

  return layout.home.filter((b) => b.on).map((b) => <Fragment key={b.id}>{blocks[b.id]}</Fragment>);
}
