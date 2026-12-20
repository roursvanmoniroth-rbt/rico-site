import { PageHeader } from "@/components/ui/card";
import { Pagination } from "@/components/Pagination";
import { requireStaff } from "@/lib/auth";
import { getDict } from "@/lib/i18n/server";
import { getActivity } from "@/lib/staff-data";

const PAGE = 50;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff(["admin", "stock_manager"]);
  const sp = await searchParams;
  const { t } = await getDict();
  const page = Math.max(1, Number(sp.page) || 1);
  const rows = await getActivity(PAGE + 1, (page - 1) * PAGE);
  const hasMore = rows.length > PAGE;
  return (
    <div>
      <PageHeader title={t.navActivity} description="Important changes: products, prices, stock, photos, staff and settings." />
      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase text-ink-400">
            <tr><th className="px-4 py-2">When</th><th className="px-4 py-2">Who</th><th className="px-4 py-2">Action</th><th className="px-4 py-2">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.slice(0, PAGE).map((a) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap px-4 py-2 text-ink-400">{new Date(a.created_at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" })}</td>
                <td className="px-4 py-2">{a.actor_name}</td>
                <td className="px-4 py-2 font-mono text-xs">{a.action}</td>
                <td className="px-4 py-2">{a.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} total={hasMore ? page * PAGE + 1 : (page - 1) * PAGE + rows.length} pageSize={PAGE} basePath="/staff/activity" params={sp} t={t} />
    </div>
  );
}
