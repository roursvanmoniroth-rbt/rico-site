"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Search, X } from "lucide-react";
import type { Dict, Locale } from "@/lib/i18n/dict";
import { sortSizes } from "@/lib/format";
import { pick } from "@/lib/i18n/pick";
import type { Branch, Category, Colour, Size } from "@/lib/types";

/**
 * Filters live in the URL (?category=…&colour=…&size=…) so results are server-rendered,
 * paginated in the database, and the browser Back button works.
 * Used by the public catalogue (mode="public") and the staff search (mode="staff").
 */
export function CatalogFilters(props: {
  mode: "public" | "staff";
  t: Dict;
  locale: Locale;
  categories: Category[];
  colours: Colour[];
  sizes: Size[];
  categorySizes: Record<string, string[]>;
  branches?: Branch[];
  userBranchId?: string | null;
  showPrice: boolean;
  total: number;
}) {
  const { mode, t, locale, categories, colours, sizes, categorySizes, branches = [], showPrice, total } = props;
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const first = useRef(true);

  // Public pages use category slugs in the URL; staff pages use ids.
  const catKey = (c: Category) => (mode === "public" ? c.slug : c.id);
  const currentCat = categories.find((c) => catKey(c) === sp.get("category"));

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    next.delete("page");
    start(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  // Debounced search-as-you-type
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const h = setTimeout(() => {
      if ((sp.get("q") ?? "") !== q) update({ q: q || null });
    }, 300);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const sizeList = currentCat && categorySizes[currentCat.id]?.length
    ? categorySizes[currentCat.id].map((id) => sizes.find((s) => s.id === id)).filter(Boolean) as Size[]
    : sortSizes(sizes);

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors ${active ? "border-ink bg-ink text-white" : "border-neutral-300 bg-white hover:border-ink"}`;

  const activeCount = ["category", "colour", "size", "min", "max", "stock", "branch", "q"].filter((k) => sp.get(k)).length;

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-300" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="h-10 w-full rounded-md border border-neutral-300 bg-white pl-9 pr-9 text-sm focus:border-ink focus:outline-none"
          aria-label={t.search}
          autoFocus={mode === "staff"}
          inputMode="search"
        />
        {pending && <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-ink-300" />}
      </div>

      {/* Category */}
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-400">{t.category}</p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none sm:flex-wrap">
          <button className={chip(!currentCat)} onClick={() => update({ category: null, size: null })}>{t.all}</button>
          {categories.map((c) => (
            <button key={c.id} className={chip(currentCat?.id === c.id)} onClick={() => update({ category: catKey(c), size: null })}>
              {pick(locale, c.name_en, c.name_km)}
            </button>
          ))}
        </div>
      </div>

      {/* Colour */}
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-400">{t.colour}</p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none sm:flex-wrap">
          <button className={chip(!sp.get("colour"))} onClick={() => update({ colour: null })}>{t.all}</button>
          {colours.map((c) => (
            <button key={c.id} className={chip(sp.get("colour") === c.id)} onClick={() => update({ colour: sp.get("colour") === c.id ? null : c.id })}>
              <span className="mr-1.5 inline-block h-3 w-3 rounded-full border border-neutral-300 align-[-1px]" style={{ background: c.hex }} />
              {pick(locale, c.name_en, c.name_km)}
            </button>
          ))}
        </div>
      </div>

      {/* Size */}
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-400">{t.size}</p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none sm:flex-wrap">
          <button className={chip(!sp.get("size"))} onClick={() => update({ size: null })}>{t.all}</button>
          {sizeList.map((s) => (
            <button key={s.id} className={`${chip(sp.get("size") === s.id)} min-w-[44px]`} onClick={() => update({ size: sp.get("size") === s.id ? null : s.id })}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Row: stock / branch / price / sort */}
      <div className={`grid grid-cols-2 gap-3 ${mode === "staff" ? "md:grid-cols-5" : ""}`}>
        {mode === "staff" ? (
          <label className="text-xs text-ink-400">
            {t.stock}
            <select className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm text-ink" value={sp.get("stock") ?? "in_stock"} onChange={(e) => update({ stock: e.target.value })}>
              <option value="in_stock">{t.inStock}</option>
              <option value="any">{t.anyStock}</option>
              <option value="out_of_stock">{t.outOfStock}</option>
            </select>
          </label>
        ) : (
          <label className="flex items-end gap-2 pb-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-ink" checked={sp.get("stock") === "in_stock"} onChange={(e) => update({ stock: e.target.checked ? "in_stock" : null })} />
            {t.inStockOnly}
          </label>
        )}

        {mode === "staff" && (
          <label className="text-xs text-ink-400">
            {t.branch}
            <select className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm text-ink" value={sp.get("branch") ?? ""} onChange={(e) => update({ branch: e.target.value || null })}>
              <option value="">{t.allBranches}</option>
              {props.userBranchId && <option value={props.userBranchId}>{t.myBranch}</option>}
              {branches.filter((b) => b.id !== props.userBranchId).map((b) => (
                <option key={b.id} value={b.id}>{pick(locale, b.name_en, b.name_km)}</option>
              ))}
            </select>
          </label>
        )}

        {showPrice && (
          <div className={`col-span-2 flex items-end gap-2 ${mode === "staff" ? "md:col-span-1" : ""}`}>
            <label className="flex-1 text-xs text-ink-400">
              {t.minPrice}
              <input type="number" min={0} inputMode="decimal" defaultValue={sp.get("min") ?? ""} onBlur={(e) => update({ min: e.target.value || null })} className="mt-1 h-10 w-full rounded-md border border-neutral-300 px-2 text-sm text-ink" />
            </label>
            <label className="flex-1 text-xs text-ink-400">
              {t.maxPrice}
              <input type="number" min={0} inputMode="decimal" defaultValue={sp.get("max") ?? ""} onBlur={(e) => update({ max: e.target.value || null })} className="mt-1 h-10 w-full rounded-md border border-neutral-300 px-2 text-sm text-ink" />
            </label>
          </div>
        )}

        <label className="text-xs text-ink-400">
          {t.sortBy}
          <select className="mt-1 h-10 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm text-ink" value={sp.get("sort") ?? "newest"} onChange={(e) => update({ sort: e.target.value })}>
            <option value="newest">{t.sortNewest}</option>
            <option value="oldest">{t.sortOldest}</option>
            <option value="code">{t.sortCode}</option>
            {showPrice && <option value="price_asc">{t.sortPriceAsc}</option>}
            {showPrice && <option value="price_desc">{t.sortPriceDesc}</option>}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between border-t border-neutral-100 pt-3 text-sm">
        <span className="text-ink-400">
          <strong className="text-ink">{total.toLocaleString()}</strong> {t.results}
        </span>
        {activeCount > 0 && (
          <button
            onClick={() => {
              setQ("");
              start(() => router.push(pathname + (mode === "staff" ? "?stock=in_stock" : "")));
            }}
            className="inline-flex items-center gap-1 text-ink-400 hover:text-ink"
          >
            <X className="h-4 w-4" /> {t.clearFilters}
          </button>
        )}
      </div>
    </div>
  );
}
