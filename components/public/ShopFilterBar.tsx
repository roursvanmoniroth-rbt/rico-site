"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { CatalogFilters } from "@/components/CatalogFilters";
import { Drawer } from "./Drawer";
import { pick } from "@/lib/i18n/pick";

/** Sticky bar above the product grid: filter button, category shortcuts and the number of results. */
export function ShopFilterBar(props: Omit<React.ComponentProps<typeof CatalogFilters>, "mode">) {
  const { t, locale, categories, total } = props;
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const current = sp.get("category");
  const active = ["colour", "size", "min", "max", "stock"].filter((k) => sp.get(k)).length;
  return (
    <div className="sticky top-[136px] z-30 flex items-center gap-3 border-t border-neutral-200 bg-white pr-4 lg:top-28 lg:pr-10">
      <button type="button" onClick={() => setOpen(true)} className="flex h-14 shrink-0 items-center gap-3 bg-gold-800 px-5 text-sm font-medium text-white hover:bg-gold">
        <SlidersHorizontal className="h-4 w-4" /> {t.filters}{active > 0 && ` (${active})`}
      </button>
      <div className="flex flex-1 gap-2 overflow-x-auto scrollbar-none">
        {categories.map((c) => (
          <Link key={c.id} href={current === c.slug ? "/products" : `/products?category=${c.slug}`} aria-current={current === c.slug ? "page" : undefined}
            className={`flex h-10 shrink-0 items-center border px-3 text-sm ${current === c.slug ? "border-gold-800 bg-gold-800 text-white" : "border-neutral-400 hover:border-gold hover:text-gold"}`}>
            {pick(locale, c.name_en, c.name_km)}
          </Link>
        ))}
      </div>
      <span className="hidden shrink-0 text-sm text-ink-400 sm:block">{total.toLocaleString("en-US")} {t.results}</span>
      <Drawer open={open} onClose={() => setOpen(false)} title={t.filters} closeLabel={t.close}
        footer={<button type="button" onClick={() => setOpen(false)} className="h-12 w-full bg-gold text-sm font-medium text-white hover:bg-gold-600">{total.toLocaleString("en-US")} {t.results}</button>}>
        <CatalogFilters mode="public" {...props} />
      </Drawer>
    </div>
  );
}
