"use server";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";
import { normalizeLayout, type Layout } from "@/lib/layout";

export async function saveLayout(layout: Layout): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const value = normalizeLayout(layout);
    const { error } = await supabase.from("site_settings").upsert([{ key: "layout", value, is_public: true }]);
    if (error) return { ok: false, error: error.message };
    await logActivity(supabase, user.id, "settings.update", { type: "settings" }, "Updated website layout", { ...value });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
