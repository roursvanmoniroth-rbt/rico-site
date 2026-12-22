import { Card, CardHeader, Notice, PageHeader } from "@/components/ui/card";
import { SettingsForm } from "@/components/staff/SettingsForm";
import { TelegramAlerts } from "@/components/staff/TelegramAlerts";
import { PosMappingImport } from "@/components/staff/PosMappingImport";
import { requireStaff } from "@/lib/auth";
import { getPublicSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { getAlertChat, hasTelegramBot } from "@/lib/telegram";
import { posStatus } from "@/lib/pos/client";

export default async function SettingsPage() {
  await requireStaff(["admin"]);
  const supabase = await createClient();
  const [settings, alertChat, { count: mappings }] = await Promise.all([
    getPublicSettings(),
    getAlertChat(),
    supabase.from("pos_product_mappings").select("pos_code", { count: "exact", head: true }),
  ]);
  const pos = posStatus();
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" />
      <SettingsForm initial={settings} />
      <TelegramAlerts hasBot={hasTelegramBot()} current={alertChat} />
      <Card>
        <CardHeader title="POS integration (future phase)" description="The existing POS stays in charge of sales. This website only reads stock from it." />
        <div className="space-y-4 p-5 text-sm">
          <Notice tone={pos.configured ? "info" : "warn"}>
            {pos.configured
              ? "POS credentials are present, but no POS connector is implemented yet. A developer must write it from the POS vendor’s API documentation (lib/pos/client.ts)."
              : "Not connected. Stock is managed manually or imported from POS export files (Stock Availability → Import stock from file)."}
          </Notice>
          <ul className="list-disc space-y-1 pl-5 text-ink-600">
            <li>POS code mappings saved: <strong>{mappings ?? 0}</strong>. Use these when the POS uses different item codes from this website’s SKUs.</li>
            <li>Every import records its time, results and row errors (see Stock Availability → Import history).</li>
            <li>Counts older than the latest manual change are refused instead of overwriting it.</li>
          </ul>
          <PosMappingImport />
        </div>
      </Card>
    </div>
  );
}
