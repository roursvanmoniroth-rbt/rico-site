import Link from "next/link";
import { Download } from "lucide-react";
import { Badge, Card, CardHeader, Notice, PageHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StockMatrix } from "@/components/staff/StockMatrix";
import { StockImport } from "@/components/staff/StockImport";
import { ProductImage } from "@/components/ProductImage";
import { requireStaff, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n/server";
import { getBranches, getColours, getSizes } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { getStaffProduct } from "@/lib/staff-data";
import { timeAgo } from "@/lib/format";
import type { SearchRow } from "@/lib/types";

export default async function StockPage({ searchParams }: { searchParams: Promise<{ q?: string; product?: string; run?: string }> }) {
  const sp = await searchParams;
  const user = await requireStaff();
  const { t, locale } = await getDict();
  const supabase = await createClient();
  const editor = can.manageStock(user.role);

  const [{ data: found }, selected, colours, sizes, branches, runsRes] = await Promise.all([
    sp.q ? supabase.rpc("staff_search_products", { p_q: sp.q, p_stock: "any", p_status: "all", p_limit: 12 }) : Promise.resolve({ data: [] }),
    sp.product ? getStaffProduct(sp.product) : Promise.resolve(null),
    getColours(), getSizes(), getBranches(),
    editor ? supabase.from("pos_sync_runs").select("*").order("started_at", { ascending: false }).limit(10) : Promise.resolve({ data: [] }),
  ]);
  const results = (found ?? []) as SearchRow[];
  const runs = (runsRes.data ?? []) as { id: number; source: string; file_name: string; started_at: string; status: string; rows_total: number; rows_applied: number; rows_failed: number }[];
  const { data: errors } = sp.run && editor
    ? await supabase.from("pos_sync_errors").select("row_number, message, payload").eq("run_id", Number(sp.run)).order("row_number").limit(500)
    : { data: null };

  return (
    <div className="space-y-6">
      <PageHeader title={t.navStock} description="Stock is organised Product → Colour → Size → Branch."
        actions={<a href="/staff/stock/export"><Button variant="outline" size="sm"><Download className="h-4 w-4" /> Export CSV</Button></a>} />
      <Notice tone="info">{t.stockNotLive}</Notice>

      <Card>
        <CardHeader title={t.findProduct} />
        <div className="space-y-3 p-4">
          <form className="flex gap-2">
            <input name="q" defaultValue={sp.q} placeholder={t.searchPlaceholder} className="h-10 flex-1 rounded-md border border-neutral-300 px-3 text-sm" autoFocus={!sp.product} />
            <Button>{t.search}</Button>
          </form>
          {results.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((r) => (
                <Link key={r.id} href={`/staff/stock?q=${encodeURIComponent(sp.q ?? "")}&product=${r.id}`}
                  className={`flex items-center gap-3 rounded-md border p-2 text-sm hover:border-ink ${sp.product === r.id ? "border-ink" : "border-neutral-200"}`}>
                  <div className="h-14 w-12 shrink-0 overflow-hidden rounded bg-neutral-100"><ProductImage path={r.thumb_path} alt="" /></div>
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold">{r.code}</p>
                    <p className="truncate">{r.name_en}</p>
                    <p className="text-xs text-ink-400">{t.totalStock}: {r.total_stock}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
          {sp.q && results.length === 0 && <p className="text-sm text-ink-400">{t.noResults}</p>}
        </div>
      </Card>

      {selected && (
        <Card>
          <CardHeader title={`${selected.product.code} — ${selected.product.name_en}`} description={editor ? undefined : t.readOnly}
            action={<Link href={`/staff/products/${selected.product.id}`} className="text-sm underline">Open product</Link>} />
          <div className="p-4">
            <StockMatrix t={t} locale={locale} productId={selected.product.id} productCode={selected.product.code} colours={colours} sizes={sizes}
              branches={branches} variants={selected.variants} stock={selected.stock} editable={editor} userBranchId={user.branch_id} />
          </div>
        </Card>
      )}

      {editor && (
        <Card>
          <CardHeader title="Import stock from file" description="Use this until the POS is connected directly." />
          <div className="p-4"><StockImport /></div>
        </Card>
      )}

      {editor && (
        <Card>
          <CardHeader title="Import history" description="Every import is recorded with its errors." />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-left text-xs uppercase text-ink-400">
                <tr><th className="px-4 py-2">When</th><th className="px-4 py-2">File</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Applied</th><th className="px-4 py-2">Errors</th></tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {runs.length === 0 && <tr><td colSpan={5} className="px-4 py-4 text-ink-400">{t.never}</td></tr>}
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2">{timeAgo(r.started_at)}</td>
                    <td className="px-4 py-2">{r.file_name || r.source}</td>
                    <td className="px-4 py-2"><Badge tone={r.status === "success" ? "green" : r.status === "partial" ? "amber" : "red"}>{r.status}</Badge></td>
                    <td className="px-4 py-2">{r.rows_applied} / {r.rows_total}</td>
                    <td className="px-4 py-2">{r.rows_failed > 0 ? <Link className="underline" href={`/staff/stock?run=${r.id}#errors`}>{r.rows_failed} — view</Link> : 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {errors && (
            <div id="errors" className="border-t border-neutral-100 p-4">
              <h3 className="mb-2 text-sm font-semibold">Errors in import #{sp.run}</h3>
              <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
                {errors.map((e) => <li key={e.row_number}><span className="font-mono text-xs text-ink-400">row {e.row_number + 1}:</span> {e.message}</li>)}
              </ul>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
