import "server-only";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** site_settings key holding the Telegram group that receives order alerts. */
export const ALERT_CHAT_KEY = "telegram_alert_chat";
export interface AlertChat { id: string; title: string }

export const hasTelegramBot = () => Boolean(process.env.TELEGRAM_BOT_TOKEN);

async function call<T>(method: string, body: Record<string, unknown> = {}): Promise<T> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set.");
  let json: { ok: boolean; result?: T; description?: string };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    json = await res.json();
  } catch {
    // The original error can contain the address, and the address contains the token
    throw new Error("Telegram could not be reached.");
  }
  if (!json.ok) throw new Error(`Telegram: ${json.description ?? "request refused"}`);
  return json.result as T;
}

export const sendTelegram = (chatId: string, text: string) =>
  call("sendMessage", { chat_id: chatId, text, link_preview_options: { is_disabled: true } });

interface Chat { id: number; type: string; title?: string }

/** Groups the bot was added to or saw a message in during the last day. */
export async function findGroups(): Promise<AlertChat[]> {
  const updates = await call<{ message?: { chat: Chat }; my_chat_member?: { chat: Chat; new_chat_member: { status: string } } }[]>(
    "getUpdates", { allowed_updates: ["message", "my_chat_member"] });
  const groups = new Map<string, string>();
  for (const u of updates) {
    const chat = u.message?.chat ?? u.my_chat_member?.chat;
    if (!chat || !["group", "supergroup"].includes(chat.type)) continue;
    if (u.my_chat_member && ["left", "kicked"].includes(u.my_chat_member.new_chat_member.status)) groups.delete(String(chat.id));
    else groups.set(String(chat.id), chat.title ?? String(chat.id));
  }
  return [...groups].map(([id, title]) => ({ id, title }));
}

export async function getAlertChat(): Promise<AlertChat | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("site_settings").select("value").eq("key", ALERT_CHAT_KEY).maybeSingle();
  const v = data?.value as Partial<AlertChat> | null | undefined;
  return v?.id ? { id: v.id, title: v.title ?? v.id } : null;
}

/** Tells the staff group about a web order. Customer name, phone and address stay in the staff area. */
export async function alertNewOrder(chat: AlertChat, o: { number: string; method: string; payment: string; items: { code: string; quantity: number }[] }) {
  await sendTelegram(chat.id, [
    `🔔 New web order ${o.number}`,
    `ការបញ្ជាទិញថ្មីលើវេប ${o.number}`,
    "",
    ...o.items.map((i) => `• ${i.code} × ${i.quantity}`),
    "",
    `${o.method === "delivery" ? "Delivery / ដឹកជញ្ជូន" : "Pick up / មកយកនៅហាង"} · ${o.payment === "cod" ? "Cash / សាច់ប្រាក់" : "Bank, KHQR / ធនាគារ"}`,
    "",
    `${SITE_URL}/staff/orders`,
  ].join("\n"));
}
