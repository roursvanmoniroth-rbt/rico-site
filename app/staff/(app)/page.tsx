import Link from "next/link";
import { Boxes, ImagePlus, PlusCircle, Search } from "lucide-react";
import { Card, CardHeader, Notice, PageHeader } from "@/components/ui/card";
import { requireStaff, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getActivity } from "@/lib/staff-data";
import { timeAgo } from "@/lib/format";

interface Stats {
  products_active: number; products_draft: number; products_archived: number; variants: number;
  units_in_stock: number; variants_out: number; no_photo: number; unlinked_images: number;
  branches: number; new_arrivals: number;
  last_import: { id: number; source: string; file_name: string; finished_at: string | null; status: string; rows_applied: number; rows_failed: number } | null;
}

export default async function Overview({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const user = await requireStaff();
  const { t } = await getDict();
  const supabase = await createClient();
  const [{ data }, activity] = await Promise.all([supabase.rpc("dashboard_stats"), getActivity(12)]);
  const s = data as Stats | null;

  const stat = (label: string, value: number | string | undefined, href?: string) => {
    const body = (
      <Card className="p-5 transition-colors hover:border-neutral-300">
        <p className="text-xs uppercase tracking-wide text-ink-400">{label}</p>
        <p className="mt-2 text-2xl font-semibold">{typeof value === "number" ? value.toLocaleString() : value ?? "—"}</p>
      </Card>
    );
    return href ? <Link href={href}>{body}</Link> : body;
  };

  const quick = [
    { href: "/staff/products", label: t.findProduct, icon: Search, show: true },
    { href: "/staff/stock", label: t.updateStock, icon: Boxes, show: can.manageStock(user.role) },
    { href: "/staff/products/new", label: t.addProduct, icon: PlusCircle, show: can.manageProducts(user.role) },
    { href: "/staff/images", label: t.uploadImages, icon: ImagePlus, show: can.manageProducts(user.role) },
  ].filter((q) => q.show);

  return (
    <div className="space-y-6">
      <PageHeader title={`${t.navOverview}`} description={user.full_name} />
      {sp.error === "forbidden" && <Notice tone="warn">You don’t have permission to open that page.</Notice>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {quick.map((q) => (
          <Link key={q.href} href={q.href} className="flex items-center gap-3 rounded-lg bg-ink px-4 py-4 text-sm font-medium text-white hover:bg-ink-600">
            <q.icon className="h-5 w-5 text-gold" /> {q.label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat(t.activeProducts, s?.products_active, "/staff/products?stock=any")}
        {stat(t.draftProducts, s?.products_draft, "/staff/products?stock=any&status=draft")}
        {stat(t.unitsInStock, s?.units_in_stock, "/staff/stock")}
        {stat(t.variantsOut, s?.variants_out, "/staff/products?stock=out_of_stock")}
        {stat(t.productsNoPhoto, s?.no_photo)}
        {stat(t.unlinkedImages, s?.unlinked_images, can.manageProducts(user.role) ? "/staff/images?filter=unlinked" : undefined)}
        {stat(t.newArrivals, s?.new_arrivals, "/staff/products?stock=any&flag=new")}
        {stat(t.navBranches, s?.branches)}
      </div>

      <Notice tone="info">
        {t.stockNotLive}{" "}
        <span className="text-sky-700">
          {t.lastImport}: {s?.last_import?.finished_at
            ? `${timeAgo(s.last_import.finished_at)} — ${s.last_import.file_name || s.last_import.source} (${s.last_import.rows_applied} ok, ${s.last_import.rows_failed} failed)`
            : t.never}
        </span>
      </Notice>

      <Card>
        <CardHeader title={t.recentActivity} action={can.manageStock(user.role) ? <Link href="/staff/activity" className="text-sm text-ink-400 hover:text-ink">{t.viewAll}</Link> : undefined} />
        <ul className="divide-y divide-neutral-100">
          {activity.length === 0 && <li className="px-5 py-6 text-sm text-ink-400">—</li>}
          {activity.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
              <div>
                <p className="text-ink">{a.summary || a.action}</p>
                <p className="text-xs text-ink-400">{a.actor_name} · {a.action}</p>
              </div>
              <span className="shrink-0 text-xs text-ink-400">{timeAgo(a.created_at)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
