import { PageHeader } from "@/components/ui/card";
import { LayoutForm } from "@/components/staff/LayoutForm";
import { requireStaff } from "@/lib/auth";
import { getDict } from "@/lib/i18n/server";
import { getPublicSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export default async function DesignPage() {
  await requireStaff(["admin"]);
  const supabase = await createClient();
  const [{ t, locale }, settings, { data }] = await Promise.all([
    getDict(),
    getPublicSettings(),
    supabase.from("products").select("code, name_en, name_km").eq("status", "active").order("code"),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title={t.navLayout} description={t.layoutIntro} />
      <LayoutForm initial={settings.layout} products={data ?? []} t={t} locale={locale} />
    </div>
  );
}
