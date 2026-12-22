import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Branch, Category, Colour, SearchRow, Size } from "@/lib/types";

export const PAGE_SIZE = 24;

export const getCategories = cache(async (): Promise<Category[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("*").eq("is_active", true).order("sort_order");
  return (data ?? []) as Category[];
});

/** Active categories that have at least one product on the website. */
export const getShopCategories = cache(async (): Promise<Category[]> => {
  const supabase = await createClient();
  const [all, { data, error }] = await Promise.all([getCategories(), supabase.rpc("public_category_counts")]);
  if (error) return all;
  const used = new Set((data as { category_id: string }[]).map((r) => r.category_id));
  return all.filter((c) => used.has(c.id));
});

export const getAllCategories = cache(async (): Promise<Category[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("*").order("sort_order");
  return (data ?? []) as Category[];
});

export const getColours = cache(async (): Promise<Colour[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("colours").select("*").order("sort_order").order("name_en");
  return (data ?? []) as Colour[];
});

export const getSizes = cache(async (): Promise<Size[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("sizes").select("*").order("sort_order");
  return (data ?? []) as Size[];
});

/** category_id -> size ids, in display order */
export const getCategorySizes = cache(async (): Promise<Record<string, string[]>> => {
  const supabase = await createClient();
  const { data } = await supabase.from("category_sizes").select("category_id, size_id, sort_order").order("sort_order");
  const map: Record<string, string[]> = {};
  for (const r of data ?? []) (map[r.category_id] ??= []).push(r.size_id);
  return map;
});

export const getBranches = cache(async (includeInactive = false): Promise<Branch[]> => {
  const supabase = await createClient();
  let q = supabase.from("branches").select("*").order("sort_order").order("name_en");
  if (!includeInactive) q = q.eq("is_active", true);
  const { data } = await q;
  return (data ?? []) as Branch[];
});

export interface PublicSearchParams {
  q?: string; category?: string; colour?: string; size?: string;
  min?: number; max?: number; inStock?: boolean; flag?: "new" | "featured" | "best";
  sort?: string; page?: number; limit?: number;
}

export async function searchPublic(p: PublicSearchParams): Promise<{ rows: SearchRow[]; total: number; error?: string }> {
  const supabase = await createClient();
  const limit = p.limit ?? PAGE_SIZE;
  const { data, error } = await supabase.rpc("public_search_products", {
    p_q: p.q || null,
    p_category: p.category || null,
    p_colour: p.colour || null,
    p_size: p.size || null,
    p_min_price: p.min ?? null,
    p_max_price: p.max ?? null,
    p_in_stock: p.inStock ?? false,
    p_flag: p.flag ?? null,
    p_sort: p.sort || "newest",
    p_limit: limit,
    p_offset: ((p.page ?? 1) - 1) * limit,
  });
  if (error) return { rows: [], total: 0, error: error.message };
  const rows = (data ?? []) as SearchRow[];
  return { rows, total: rows[0]?.total_count ?? 0 };
}

export interface PublicProductDetail {
  id: string; code: string; name_en: string; name_km: string; description_en: string; description_km: string;
  features_en: string; features_km: string; fabric_en: string; fabric_km: string;
  fit_en: string; fit_km: string; care_en: string; care_km: string;
  price: number | null; is_new_arrival: boolean;
  /** False until the admin enters a price above 0. Known even when prices are hidden. */
  has_price: boolean;
  category: { id: string; slug: string; name_en: string; name_km: string };
  images: { id: string; path: string; thumb: string; type: string; colour_id: string | null; caption_en: string; caption_km: string }[];
  variants: { colour_id: string; size_id: string; in_stock: boolean }[];
  colours: { id: string; name_en: string; name_km: string; hex: string; code: string | null }[];
  sizes: { id: string; label: string }[];
}

export const getPublicProduct = cache(async (code: string): Promise<PublicProductDetail | null> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_product_detail", { p_code: code });
  return (data as PublicProductDetail | null) ?? null;
});

/** A colour's own code (e.g. 2202-16) → the style's code and that colour, for old links and typed codes. */
export const findColourCode = cache(async (code: string): Promise<{ code: string; colour_id: string } | null> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_find_colour_code", { p_code: code });
  return (data as { code: string; colour_id: string } | null) ?? null;
});

/** Parse URL search params into typed values (shared by public and staff pages). */
export function readParams(sp: Record<string, string | string[] | undefined>) {
  const s = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const n = (k: string) => {
    const v = s(k);
    const x = v !== undefined ? Number(v) : NaN;
    return Number.isFinite(x) ? x : undefined;
  };
  return { s, n };
}
