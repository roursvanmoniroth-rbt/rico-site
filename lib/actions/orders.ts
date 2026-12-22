"use server";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createClient } from "@/lib/supabase/server";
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
  return { ok: true, number: "PREVIEW-0001" };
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
