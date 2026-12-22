import { Search, LogOut } from "lucide-react";
import { OrderAlert } from "@/components/staff/OrderAlert";
import { Sidebar } from "@/components/staff/Sidebar";
import { LanguageSwitcher } from "@/components/public/LanguageSwitcher";
import { requireStaff } from "@/lib/auth";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { countNewOrders, getLatestOrder } from "@/lib/staff-data";
import { signOut } from "@/lib/actions/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/SetupNotice";

export const dynamic = "force-dynamic";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return <SetupNotice />;
  const user = await requireStaff();
  const [{ t, locale }, s, newOrders, latest] = await Promise.all([getDict(), getPublicSettings(), countNewOrders(), getLatestOrder()]);
  const roleLabel = user.role === "admin" ? t.roleAdmin : user.role === "stock_manager" ? t.roleStockManager : t.roleStaff;
  return (
    <div className="min-h-screen bg-neutral-50">
      <Sidebar t={t} role={user.role} brand={s.brand_name} newOrders={newOrders} />
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-neutral-200 bg-white px-4 pl-14 lg:pl-6">
          <form action="/staff/products" className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-300" />
            <input name="q" placeholder={t.searchPlaceholder} className="h-9 w-full rounded-md border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-sm focus:border-ink focus:bg-white focus:outline-none" />
            <input type="hidden" name="stock" value="any" />
          </form>
          <div className="ml-auto flex items-center gap-3">
            <OrderAlert t={t} initial={latest} />
            <LanguageSwitcher locale={locale} className="hidden sm:inline-flex" />
            <div className="hidden text-right text-xs leading-tight md:block">
              <p className="font-medium text-ink">{user.full_name}</p>
              <p className="text-ink-400">{roleLabel}</p>
            </div>
            <form action={signOut}>
              <button className="rounded-md p-2 text-ink-400 hover:bg-neutral-100 hover:text-ink" title={t.signOut} aria-label={t.signOut}>
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
