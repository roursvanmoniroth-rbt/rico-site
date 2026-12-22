import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ShopFilterBar } from "@/components/public/ShopFilterBar";
import { Pagination } from "@/components/Pagination";
import { GridFill, PRODUCT_GRID, ProductCard } from "@/components/public/ProductCard";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { getCategorySizes, getColours, getShopCategories, getSizes, PAGE_SIZE, readParams, searchPublic } from "@/lib/catalog";
import { pick } from "@/lib/i18n/pick";

export const metadata: Metadata = { title: "Shop" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { s: str, n } = readParams(sp);
  const [{ t, locale }, settings, categories, colours, sizes, categorySizes] = await Promise.all([
    getDict(), getPublicSettings(), getShopCategories(), getColours(), getSizes(), getCategorySizes(),
  ]);
  const cat = categories.find((c) => c.slug === str("category"));
  const flag = str("flag") as "new" | "featured" | "best" | undefined;
  const page = Math.max(1, n("page") ?? 1);
  const q = str("q");
  const { rows, total } = await searchPublic({
    q, category: cat?.id, colour: str("colour"), size: str("size"),
    min: n("min"), max: n("max"), inStock: str("stock") === "in_stock",
    flag: flag && ["new", "featured", "best"].includes(flag) ? flag : undefined,
    sort: str("sort"), page,
  });
  const heading = q ? `“${q}”` : cat ? pick(locale, cat.name_en, cat.name_km)
    : flag === "new" ? t.newArrivals : flag === "featured" ? t.featured : flag === "best" ? t.bestSellers : t.menCollection;

  return (
    <div>
      <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
        <Link href={cat || flag || q ? "/products" : "/"} className="inline-flex items-center gap-2 text-sm text-ink-400 hover:text-gold">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> {cat || flag || q ? t.menCollection : t.navHome}
        </Link>
        <h1 className="mt-2 font-display text-5xl lg:text-6xl">{heading}</h1>
      </div>
      <ShopFilterBar t={t} locale={locale} categories={categories} colours={colours} sizes={sizes}
        categorySizes={categorySizes} showPrice={settings.show_prices} total={total} />
      {rows.length === 0 ? (
        <p className="border-t border-neutral-200 py-24 text-center text-ink-400">{t.noResults}</p>
      ) : (
        <div className={PRODUCT_GRID}>
          {rows.map((p) => <ProductCard key={p.id} p={p} t={t} locale={locale} currency={settings.currency_symbol} colourId={str("colour")} />)}
          <GridFill count={rows.length} />
        </div>
      )}
      <Pagination page={page} total={total} pageSize={PAGE_SIZE} basePath="/products" params={sp} t={t} />
    </div>
  );
}
