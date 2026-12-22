"use server";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createClient } from "@/lib/supabase/server";
import { ALERT_CHAT_KEY, findGroups, sendTelegram, type AlertChat } from "@/lib/telegram";

export async function findAlertGroups(): Promise<{ ok: true; groups: AlertChat[] } | { ok: false; error: string }> {
  try {
    await assertRole(["admin"]);
    return { ok: true, groups: await findGroups() };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Saves the group after a test message has reached it. null turns the alerts off. */
export async function setAlertGroup(chat: AlertChat | null): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await assertRole(["admin"]);
    if (chat) await sendTelegram(chat.id, "✅ Test: new web orders will be announced here.\nសាកល្បង៖ ការបញ្ជាទិញថ្មីលើវេបនឹងជូនដំណឹងនៅទីនេះ។");
    const supabase = await createClient();
    // Public because orders are placed by visitors who are not signed in. A group id is useless without the bot token.
    const { error } = await supabase.from("site_settings").upsert([{ key: ALERT_CHAT_KEY, value: chat ? { id: chat.id, title: chat.title } : {}, is_public: true }]);
    if (error) return { ok: false, error: error.message };
    await logActivity(supabase, user.id, "settings.update", { type: "settings" }, chat ? `Order alerts go to Telegram group ${chat.title}` : "Turned off Telegram order alerts");
    revalidatePath("/staff/settings");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
