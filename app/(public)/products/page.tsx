import type { Metadata } from "next";
import { CatalogFilters } from "@/components/CatalogFilters";
import { Pagination } from "@/components/Pagination";
import { ProductCard } from "@/components/public/ProductCard";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { getCategories, getCategorySizes, getColours, getSizes, PAGE_SIZE, readParams, searchPublic } from "@/lib/catalog";
import { pick } from "@/lib/i18n/pick";

export const metadata: Metadata = { title: "Shop" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { s: str, n } = readParams(sp);
  const [{ t, locale }, settings, categories, colours, sizes, categorySizes] = await Promise.all([
    getDict(), getPublicSettings(), getCategories(), getColours(), getSizes(), getCategorySizes(),
  ]);
  const cat = categories.find((c) => c.slug === str("category"));
  const flag = str("flag") as "new" | "featured" | "best" | undefined;
  const page = Math.max(1, n("page") ?? 1);
  const { rows, total } = await searchPublic({
    q: str("q"), category: cat?.id, colour: str("colour"), size: str("size"),
    min: n("min"), max: n("max"), inStock: str("stock") === "in_stock",
    flag: flag && ["new", "featured", "best"].includes(flag) ? flag : undefined,
    sort: str("sort"), page,
  });
  const heading = cat ? pick(locale, cat.name_en, cat.name_km)
    : flag === "new" ? t.newArrivals : flag === "featured" ? t.featured : flag === "best" ? t.bestSellers : t.allProducts;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="mb-8 font-display text-4xl text-ink">{heading}</h1>
      <div className="mb-10 rounded-lg border border-ivory-200 bg-ivory/50 p-4 sm:p-6">
        <CatalogFilters mode="public" t={t} locale={locale} categories={categories} colours={colours} sizes={sizes}
          categorySizes={categorySizes} showPrice={settings.show_prices} total={total} />
      </div>
      {rows.length === 0 ? (
        <p className="py-20 text-center text-ink-400">{t.noResults}</p>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {rows.map((p) => <ProductCard key={p.id} p={p} t={t} locale={locale} currency={settings.currency_symbol} colourId={str("colour")} />)}
        </div>
      )}
      <Pagination page={page} total={total} pageSize={PAGE_SIZE} basePath="/products" params={sp} t={t} />
    </div>
  );
}
