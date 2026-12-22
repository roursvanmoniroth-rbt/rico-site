"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { assertRole } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createClient } from "@/lib/supabase/server";
import { alertNewOrder, getAlertChat, hasTelegramBot } from "@/lib/telegram";
import type { OrderStatus } from "@/lib/types";

export interface OrderInput {
  name: string; phone: string; method: "delivery" | "pickup"; payment: "cod" | "bank";
  address: string; note: string;
  items: { code: string; colour_id: string; size_id: string; quantity: number }[];
  /** Hidden field that only bots fill in */
  website?: string;
}

const CODES = ["ORDERS_OFF", "BAD_CONTACT", "BAD_ADDRESS", "BAD_PAYMENT", "BAD_ITEMS", "OUT_OF_STOCK", "NO_PRICE", "TOO_MANY"] as const;
export type OrderError = (typeof CODES)[number] | "FAILED";

/** Customer order from the website. The database checks stock and sets names and prices. */
export async function placeOrder(input: OrderInput): Promise<{ ok: true; number: string } | { ok: false; code: OrderError; detail?: string }> {
  if (input.website) return { ok: false, code: "FAILED" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("place_order", {
    p_name: input.name, p_phone: input.phone, p_method: input.method, p_payment: input.payment,
    p_address: input.address, p_note: input.note, p_items: input.items,
  });
  if (error) {
    const code = CODES.find((c) => c === error.message);
    if (!code) console.error("placeOrder", error);
    return { ok: false, code: code ?? "FAILED", detail: code && error.details ? error.details : undefined };
  }
  const number = data as string;
  if (hasTelegramBot()) {
    const chat = await getAlertChat();
    // Sent after the customer has their answer: a Telegram problem never affects the order
    if (chat) after(() => alertNewOrder(chat, { number, method: input.method, payment: input.payment, items: input.items }).catch((e) => console.error("alertNewOrder", number, (e as Error).message)));
  }
  return { ok: true, number };
}

export async function setOrderStatus(id: string, status: OrderStatus): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await assertRole(["admin", "stock_manager", "staff"]);
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("set_order_status", { p_id: id, p_status: status });
    if (error) return { ok: false, error: error.message };
    await logActivity(supabase, user.id, "order.status", { type: "order", id }, `Order ${data} set to ${status}`);
    revalidatePath("/staff", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
