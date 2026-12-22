import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Order, OrderStatus } from "@/lib/types";

export interface ActivityRow {
  id: number; action: string; entity_type: string; entity_id: string; summary: string; created_at: string;
  actor_name: string;
}

export async function getActivity(limit = 20, offset = 0): Promise<ActivityRow[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("activity_logs").select("id, action, entity_type, entity_id, summary, created_at, actor_id")
    .order("created_at", { ascending: false }).range(offset, offset + limit - 1);
  const ids = [...new Set((data ?? []).map((r) => r.actor_id).filter(Boolean))];
  const { data: people } = ids.length
    ? await supabase.from("staff_profiles").select("id, full_name, email").in("id", ids)
    : { data: [] as { id: string; full_name: string; email: string }[] };
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email]));
  return (data ?? []).map((r) => ({ ...r, actor_name: names.get(r.actor_id) ?? "—" }));
}

export interface VariantRow { id: string; colour_id: string; size_id: string; sku: string; is_active: boolean }
export interface StockCell { variant_id: string; branch_id: string; quantity: number; version: number; updated_at: string }

export async function getStaffProduct(id: string) {
  const supabase = await createClient();
  const [{ data: product }, { data: variants }, { data: images }, { data: colourCodes }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("product_variants").select("id, colour_id, size_id, sku, is_active").eq("product_id", id),
    supabase.from("product_images").select("*").eq("product_id", id).order("is_primary", { ascending: false }).order("sort_order").order("created_at"),
    supabase.from("product_colour_codes").select("colour_id, code").eq("product_id", id),
  ]);
  if (!product) return null;
  const variantIds = (variants ?? []).map((v) => v.id);
  const stock: StockCell[] = [];
  // Fetch in chunks to keep URLs short for products with many variants
  for (let i = 0; i < variantIds.length; i += 150) {
    const { data } = await supabase.from("branch_stock").select("variant_id, branch_id, quantity, version, updated_at").in("variant_id", variantIds.slice(i, i + 150));
    stock.push(...((data ?? []) as StockCell[]));
  }
  const codes = Object.fromEntries((colourCodes ?? []).map((c) => [c.colour_id as string, c.code as string]));
  return { product, variants: (variants ?? []) as VariantRow[], images: images ?? [], stock, colourCodes: codes };
}

export async function countNewOrders(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "new");
  return count ?? 0;
}

export const ORDERS_PAGE_SIZE = 30;

export async function getLatestOrder(): Promise<{ number: string; created_at: string } | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select("number, created_at").order("created_at", { ascending: false }).limit(1);
  return data?.[0] ?? null;
}

export async function getOrders(status: OrderStatus | undefined, page: number): Promise<{ orders: Order[]; total: number; error?: string }> {
  const supabase = await createClient();
  const from = (page - 1) * ORDERS_PAGE_SIZE;
  let q = supabase.from("orders").select("*, order_items(*)", { count: "exact" }).order("created_at", { ascending: false }).range(from, from + ORDERS_PAGE_SIZE - 1);
  if (status) q = q.eq("status", status);
  const { data, count, error } = await q;
  return { orders: (data ?? []) as Order[], total: count ?? 0, error: error?.message };
}
