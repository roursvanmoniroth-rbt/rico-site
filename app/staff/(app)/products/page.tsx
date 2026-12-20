import Link from "next/link";
import { Plus } from "lucide-react";
import { CatalogFilters } from "@/components/CatalogFilters";
import { Pagination } from "@/components/Pagination";
import { StaffProductCard } from "@/components/staff/StaffProductCard";
import { Button } from "@/components/ui/button";
import { Notice, PageHeader } from "@/components/ui/card";
import { requireStaff, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { getAllCategories, getBranches, getCategorySizes, getColours, getSizes, readParams } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import type { SearchRow } from "@/lib/types";

const PAGE = 24;

export default async function StaffProducts({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { s, n } = readParams(sp);
  const user = await requireStaff();
  const [{ t, locale }, settings, categories, colours, sizes, categorySizes, branches] = await Promise.all([
    getDict(), getPublicSettings(), getAllCategories(), getColours(), getSizes(), getCategorySizes(), getBranches(),
  ]);
  const page = Math.max(1, n("page") ?? 1);
  const status = s("status") && ["active", "draft", "archived", "all"].includes(s("status")!) ? s("status")! : "active";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("staff_search_products", {
    p_q: s("q") ?? null,
    p_category: s("category") ?? null,
    p_colour: s("colour") ?? null,
    p_size: s("size") ?? null,
    p_min_price: n("min") ?? null,
    p_max_price: n("max") ?? null,
    p_branch: s("branch") ?? null,
    p_stock: s("stock") ?? "in_stock",
    p_status: status,
    p_flag: s("flag") ?? null,
    p_sort: s("sort") ?? "newest",
    p_limit: PAGE,
    p_offset: (page - 1) * PAGE,
  });
  const rows = (data ?? []) as SearchRow[];
  const total = rows[0]?.total_count ?? 0;
  const contact = [settings.contact_phone, settings.telegram_username && `Telegram: ${settings.telegram_username}`].filter(Boolean).join(" · ");

  return (
    <div>
      <PageHeader title={t.navProducts}
        actions={can.manageProducts(user.role) ? (
          <>
            <Link href={`/staff/products?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => typeof v === "string")) as Record<string, string>, status: status === "all" ? "active" : "all" })}`}>
              <Button variant="outline" size="sm">{status === "all" ? "Active only" : "Include drafts & archived"}</Button>
            </Link>
            <Link href="/staff/products/new"><Button size="sm"><Plus className="h-4 w-4" /> {t.addProduct}</Button></Link>
          </>
        ) : undefined} />
      <div className="mb-6 rounded-lg border border-neutral-200 bg-white p-4">
        <CatalogFilters mode="staff" t={t} locale={locale} categories={categories} colours={colours} sizes={sizes}
          categorySizes={categorySizes} branches={branches} userBranchId={user.branch_id} showPrice total={total} />
      </div>
      {error && <Notice tone="error">{error.message}</Notice>}
      {rows.length === 0 && !error ? (
        <p className="py-16 text-center text-ink-400">{t.noResults}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {rows.map((p) => (
            <StaffProductCard key={p.id} p={p} t={t} locale={locale} currency={settings.currency_symbol}
              colourId={s("colour")} contact={contact} showPublicPrice={settings.show_prices} />
          ))}
        </div>
      )}
      <Pagination page={page} total={total} pageSize={PAGE} basePath="/staff/products" params={sp} t={t} />
    </div>
  );
}
