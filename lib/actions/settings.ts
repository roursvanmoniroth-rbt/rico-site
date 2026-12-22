"use server";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

const KEYS = ["brand_name", "show_prices", "currency_symbol", "contact_phone", "telegram_username", "messenger_username",
  "facebook_url", "contact_email", "contact_address_en", "contact_address_km", "store_hours",
  "order_web", "order_telegram", "pay_cod", "pay_bank", "bank_details", "khqr_path"] as const;

export async function saveSettings(values: Record<string, string | boolean>): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const rows = KEYS.filter((k) => k in values).map((k) => ({ key: k, value: values[k], is_public: true }));
    const { error } = await supabase.from("site_settings").upsert(rows);
    if (error) return { ok: false, error: error.message };
    await logActivity(supabase, user.id, "settings.update", { type: "settings" }, "Updated website settings", values);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Map POS item codes to website SKUs, so POS stock files/API can be matched exactly. */
export async function importPosMappings(rows: Record<string, string>[]): Promise<{ ok: boolean; error?: string; saved?: number; errors?: string[] }> {
  try {
    const user = await assertRole(["admin", "stock_manager"]);
    const supabase = await createClient();
    const skus = [...new Set(rows.map((r) => (r.sku ?? "").toUpperCase()).filter(Boolean))];
    const map = new Map<string, string>();
    for (let i = 0; i < skus.length; i += 200) {
      const { data } = await supabase.from("product_variants").select("id, sku").in("sku", skus.slice(i, i + 200));
      for (const v of data ?? []) map.set(v.sku, v.id);
    }
    const errors: string[] = [];
    const seen = new Set<string>();
    const ok = rows.flatMap((r, i) => {
      const pos = (r.pos_code ?? "").trim().toUpperCase();
      const vid = map.get((r.sku ?? "").toUpperCase());
      if (!pos || !vid) { errors.push(`Row ${i + 2}: ${!pos ? "missing pos_code" : `unknown SKU ${r.sku}`}`); return []; }
      if (seen.has(pos)) { errors.push(`Row ${i + 2}: duplicate pos_code ${pos}`); return []; }
      seen.add(pos);
      return [{ pos_code: pos, variant_id: vid }];
    });
    if (ok.length) {
      const { error } = await supabase.from("pos_product_mappings").upsert(ok);
      if (error) return { ok: false, error: error.message };
    }
    await logActivity(supabase, user.id, "pos.mapping_import", { type: "pos" }, `Imported ${ok.length} POS code mappings (${errors.length} errors)`);
    revalidatePath("/staff/settings");
    return { ok: true, saved: ok.length, errors };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
