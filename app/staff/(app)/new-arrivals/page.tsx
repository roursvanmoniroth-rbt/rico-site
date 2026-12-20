import Link from "next/link";
import { PageHeader } from "@/components/ui/card";
import { FlagToggle } from "@/components/staff/FlagToggle";
import { ProductImage } from "@/components/ProductImage";
import { Pagination } from "@/components/Pagination";
import { requireStaff } from "@/lib/auth";
import { getDict } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

const PAGE = 30;

export default async function NewArrivalsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff(["admin"]);
  const sp = await searchParams;
  const { t } = await getDict();
  const page = Math.max(1, Number(sp.page) || 1);
  const show = sp.show ?? "new";
  const supabase = await createClient();
  let q = supabase.from("products").select("id, code, name_en, is_new_arrival, is_featured, is_best_seller, created_at, product_images(thumb_path, is_primary)", { count: "exact" })
    .eq("status", "active").order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (show === "new") q = q.eq("is_new_arrival", true);
  if (show === "featured") q = q.eq("is_featured", true);
  if (show === "best") q = q.eq("is_best_seller", true);
  if (sp.q) q = q.or(`code.ilike.%${sp.q.replace(/[,()]/g, "")}%,name_en.ilike.%${sp.q.replace(/[,()]/g, "")}%`);
  const { data, count } = await q;
  const tab = (key: string, label: string) => (
    <Link href={`/staff/new-arrivals?show=${key}`} className={`rounded-full border px-3 py-1.5 text-sm ${show === key ? "border-ink bg-ink text-white" : "border-neutral-300 bg-white"}`}>{label}</Link>
  );
  return (
    <div className="space-y-4">
      <PageHeader title={t.navNewArrivals} description="Choose which products appear in New Arrivals, Featured and Best Sellers on the homepage. Changes are live immediately." />
      <div className="flex flex-wrap items-center gap-2">
        {tab("new", t.newArrivals)}{tab("featured", t.featured)}{tab("best", t.bestSellers)}{tab("all", "All active products")}
        <form className="ml-auto flex gap-2">
          <input type="hidden" name="show" value={show} />
          <input name="q" defaultValue={sp.q} placeholder={t.searchPlaceholder} className="h-9 rounded-md border border-neutral-300 px-3 text-sm" />
        </form>
      </div>
      <div className="divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-white">
        {(data ?? []).length === 0 && <p className="p-6 text-sm text-ink-400">—</p>}
        {(data ?? []).map((p) => {
          const img = [...((p.product_images ?? []) as { thumb_path: string; is_primary: boolean }[])].sort((a, b) => Number(b.is_primary) - Number(a.is_primary))[0];
          return (
            <div key={p.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="h-14 w-12 overflow-hidden rounded bg-neutral-100"><ProductImage path={img?.thumb_path ?? null} alt="" /></div>
              <Link href={`/staff/products/${p.id}`} className="min-w-[180px] flex-1">
                <p className="font-mono text-xs font-semibold">{p.code}</p>
                <p className="text-sm">{p.name_en}</p>
              </Link>
              <div className="flex gap-2">
                <FlagToggle id={p.id} flag="is_new_arrival" value={p.is_new_arrival} label={t.navNew} />
                <FlagToggle id={p.id} flag="is_featured" value={p.is_featured} label={t.featured} />
                <FlagToggle id={p.id} flag="is_best_seller" value={p.is_best_seller} label={t.bestSellers} />
              </div>
            </div>
          );
        })}
      </div>
      <Pagination page={page} total={count ?? 0} pageSize={PAGE} basePath="/staff/new-arrivals" params={sp} t={t} />
    </div>
  );
}
