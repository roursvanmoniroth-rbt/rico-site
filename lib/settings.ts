import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { normalizeLayout } from "@/lib/layout";
import type { PublicSettings } from "@/lib/types";

const DEFAULTS: PublicSettings = {
  brand_name: "RICO BUNTHOEUN",
  show_prices: true,
  currency_symbol: "$",
  contact_phone: "",
  telegram_username: "",
  messenger_username: "",
  facebook_url: "",
  contact_email: "",
  contact_address_en: "",
  contact_address_km: "",
  store_hours: "",
  order_web: true,
  order_telegram: true,
  pay_cod: true,
  pay_bank: true,
  bank_details: "",
  khqr_path: "",
  layout: normalizeLayout(null),
  extra_links: [],
};

export const getPublicSettings = cache(async (): Promise<PublicSettings> => {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("site_settings").select("key, value").eq("is_public", true);
    const out: Record<string, unknown> = { ...DEFAULTS };
    for (const row of data ?? []) out[row.key] = row.value;
    out.layout = normalizeLayout(out.layout);
    return out as unknown as PublicSettings;
  } catch {
    return DEFAULTS;
  }
});
