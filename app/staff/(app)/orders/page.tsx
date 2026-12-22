import Link from "next/link";
import { Phone } from "lucide-react";
import { Badge, Card, Notice, PageHeader } from "@/components/ui/card";
import { Pagination } from "@/components/Pagination";
import { OrderStatusButtons } from "@/components/staff/OrderStatusButtons";
import { requireStaff } from "@/lib/auth";
import { readParams } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { getOrders, ORDERS_PAGE_SIZE } from "@/lib/staff-data";
import type { OrderStatus } from "@/lib/types";

const STATUS: Record<OrderStatus, { label: string; tone: "amber" | "blue" | "green" | "neutral" }> = {
  new: { label: "New", tone: "amber" },
  confirmed: { label: "Confirmed", tone: "blue" },
  completed: { label: "Completed", tone: "green" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const { s: str, n } = readParams(sp);
  const status = Object.keys(STATUS).find((x) => x === str("status")) as OrderStatus | undefined;
  const page = Math.max(1, Math.floor(n("page") ?? 1));
  const [{ t }, settings, { orders, total, error }] = await Promise.all([getDict(), getPublicSettings(), getOrders(status, page)]);
  const tabs = [["", "All"], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])];
  return (
    <div className="space-y-6">
      <PageHeader title={t.navOrders} description="Call or message the customer to confirm the order. Orders do not change stock: update stock when you sell the item." />
      <div className="flex flex-wrap gap-2">
        {tabs.map(([k, label]) => (
          <Link key={k} href={k ? `/staff/orders?status=${k}` : "/staff/orders"} className={`rounded-full border px-3 py-1.5 text-sm ${(status ?? "") === k ? "border-ink bg-ink text-white" : "border-neutral-300 bg-white hover:border-ink"}`}>{label}</Link>
        ))}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {!error && orders.length === 0 && <p className="py-16 text-center text-ink-400">No orders here yet.</p>}
      {orders.map((o) => (
        <Card key={o.id}>
          <div className="flex flex-wrap items-center gap-3 border-b border-neutral-100 px-5 py-4">
            <p className="font-mono font-semibold">{o.number}</p>
            <Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>
            <p className="text-sm text-ink-400">{new Date(o.created_at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh", dateStyle: "medium", timeStyle: "short" })}</p>
            <div className="ml-auto"><OrderStatusButtons id={o.id} status={o.status} /></div>
          </div>
          <div className="grid gap-6 p-5 md:grid-cols-[1fr_1.4fr]">
            <div className="space-y-1 text-sm">
              <p className="text-base font-medium">{o.customer_name}</p>
              <a href={`tel:${o.phone}`} className="inline-flex items-center gap-2 text-base text-gold underline underline-offset-4"><Phone className="h-4 w-4" /> {o.phone}</a>
              <p>{o.method === "delivery" ? "Delivery" : "Pick up at the shop"} · {o.payment === "bank" ? "Bank transfer / KHQR" : o.method === "delivery" ? "Cash on delivery" : "Cash at the shop"}</p>
              {o.address && <p className="whitespace-pre-line text-ink-600">{o.address}</p>}
              {o.note && <p className="whitespace-pre-line rounded bg-neutral-50 p-2 text-ink-600">{o.note}</p>}
            </div>
            <table className="w-full self-start text-sm">
              <tbody>
                {o.order_items.map((i) => (
                  <tr key={i.id} className="border-b border-neutral-100">
                    <td className="py-2 pr-3">{i.quantity} ×</td>
                    <td className="py-2 pr-3"><span className="font-mono font-medium">{i.code}</span> {i.name}<br /><span className="text-ink-400">{i.colour}, size {i.size}</span></td>
                    <td className="py-2 text-right">{formatPrice(i.unit_price * i.quantity, settings.currency_symbol)}</td>
                  </tr>
                ))}
                <tr><td /><td className="py-2 font-medium">{t.total}</td><td className="py-2 text-right font-semibold">{formatPrice(o.order_items.reduce((sum, i) => sum + i.unit_price * i.quantity, 0), settings.currency_symbol)}</td></tr>
              </tbody>
            </table>
          </div>
        </Card>
      ))}
      <Pagination page={page} total={total} pageSize={ORDERS_PAGE_SIZE} basePath="/staff/orders" params={sp} t={t} />
    </div>
  );
}
