"use server";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";
import { IMAGE_BUCKET } from "@/lib/env";
import type { ImageType, ProductStatus } from "@/lib/types";

export interface ProductInput {
  id?: string;
  code: string; name_en: string; name_km: string; category_id: string;
  description_en: string; description_km: string; price: number; status: ProductStatus;
  features_en: string; features_km: string; fabric_en: string; fabric_km: string;
  fit_en: string; fit_km: string; care_en: string; care_km: string;
  is_new_arrival: boolean; is_featured: boolean; is_best_seller: boolean;
  colour_ids: string[]; size_ids: string[];
  /** colour id → that colour's own code (e.g. Black = 2202-16); empty = none */
  colour_codes: Record<string, string>;
}

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

function friendly(msg: string) {
  if (msg.includes("products_code_key")) return "This product code already exists. Each product needs a unique code.";
  if (msg.includes("product_colour_codes_code_key")) return "One of the colour codes is already used. Each colour code must be different.";
  if (msg.includes("product_colour_codes_code_check")) return "Colour codes may only contain letters, numbers and dashes (e.g. 2202-16).";
  if (msg.includes("products_code_check")) return "Product code may only contain capital letters, numbers and dashes (e.g. PL-001).";
  return msg;
}

export async function saveProduct(input: ProductInput): Promise<Result<{ id: string }>> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const code = input.code.trim().toUpperCase();
    if (!code || !input.name_en.trim() || !input.category_id) return { ok: false, error: "Code, English name and category are required." };
    if (!(input.price >= 0)) return { ok: false, error: "Price must be 0 or more." };
    const row = {
      code, name_en: input.name_en.trim(), name_km: input.name_km.trim(), category_id: input.category_id,
      description_en: input.description_en, description_km: input.description_km, price: input.price, status: input.status,
      features_en: input.features_en, features_km: input.features_km, fabric_en: input.fabric_en, fabric_km: input.fabric_km,
      fit_en: input.fit_en, fit_km: input.fit_km, care_en: input.care_en, care_km: input.care_km,
      is_new_arrival: input.is_new_arrival, is_featured: input.is_featured, is_best_seller: input.is_best_seller,
    };
    let id = input.id;
    let before: Record<string, unknown> | null = null;
    if (id) {
      const { data: prev } = await supabase.from("products").select("price, status, code").eq("id", id).single();
      before = prev;
      const { error } = await supabase.from("products").update(row).eq("id", id);
      if (error) return { ok: false, error: friendly(error.message) };
    } else {
      const { data, error } = await supabase.from("products").insert({ ...row, created_by: user.id }).select("id").single();
      if (error) return { ok: false, error: friendly(error.message) };
      id = data.id as string;
    }
    const { error: vErr } = await supabase.rpc("sync_product_variants", { p_product: id, p_colours: input.colour_ids, p_sizes: input.size_ids });
    if (vErr) return { ok: false, error: vErr.message };

    // Colour codes: keep one per selected colour, drop the rest
    const codes = input.colour_ids
      .map((colour_id) => ({ product_id: id!, colour_id, code: (input.colour_codes?.[colour_id] ?? "").trim().toUpperCase() }))
      .filter((c) => c.code);
    const { error: dErr } = await supabase.from("product_colour_codes").delete().eq("product_id", id!);
    if (dErr) return { ok: false, error: dErr.message };
    if (codes.length) {
      const { error: cErr } = await supabase.from("product_colour_codes").insert(codes);
      if (cErr) return { ok: false, error: friendly(cErr.message) };
    }

    const priceChanged = before && Number(before.price) !== input.price;
    await logActivity(supabase, user.id, input.id ? "product.update" : "product.create", { type: "product", id },
      input.id ? `Updated ${code}${priceChanged ? ` (price ${before!.price} → ${input.price})` : ""}` : `Created ${code}`,
      { before, after: row });
    revalidatePath("/staff/products");
    revalidatePath("/");
    return { ok: true, data: { id: id! } };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function setProductStatus(id: string, status: ProductStatus): Promise<Result> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const { data, error } = await supabase.from("products").update({ status }).eq("id", id).select("code").single();
    if (error) return { ok: false, error: error.message };
    await logActivity(supabase, user.id, `product.${status === "archived" ? "archive" : "status"}`, { type: "product", id }, `${data.code} set to ${status}`);
    revalidatePath("/staff/products");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Permanently delete. Photos are kept in the Image Library (unlinked) so nothing is lost by accident. */
export async function deleteProduct(id: string): Promise<Result> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const { data: p } = await supabase.from("products").select("code").eq("id", id).single();
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    await logActivity(supabase, user.id, "product.delete", { type: "product", id }, `Deleted ${p?.code ?? id}`);
    revalidatePath("/staff/products");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function toggleFlag(id: string, flag: "is_new_arrival" | "is_featured" | "is_best_seller", value: boolean): Promise<Result> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const { data, error } = await supabase.from("products").update({ [flag]: value }).eq("id", id).select("code").single();
    if (error) return { ok: false, error: error.message };
    await logActivity(supabase, user.id, "product.flag", { type: "product", id }, `${data.code}: ${flag.replace("is_", "")} ${value ? "on" : "off"}`);
    revalidatePath("/staff/new-arrivals");
    revalidatePath("/");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

// ---------------- Images ----------------

export interface NewImage {
  product_id: string | null; colour_id: string | null; image_type: ImageType;
  storage_path: string; thumb_path: string; file_name: string; width: number; height: number; bytes: number;
}

export async function registerImages(images: NewImage[]): Promise<Result<{ count: number }>> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const { error } = await supabase.from("product_images").insert(images.map((i, k) => ({ ...i, uploaded_by: user.id, sort_order: k })));
    if (error) return { ok: false, error: error.message };
    // Give every product that has no primary photo yet its first uploaded image as primary
    const productIds = [...new Set(images.map((i) => i.product_id).filter(Boolean))] as string[];
    for (const pid of productIds) await ensurePrimary(pid);
    await logActivity(supabase, user.id, "image.upload", { type: "image" }, `Uploaded ${images.length} image(s)`, { files: images.map((i) => i.file_name) });
    revalidatePath("/staff/images");
    return { ok: true, data: { count: images.length } };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

async function ensurePrimary(productId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("product_images").select("id, is_primary").eq("product_id", productId).order("sort_order").order("created_at");
  if (data && data.length && !data.some((d) => d.is_primary)) {
    await supabase.from("product_images").update({ is_primary: true }).eq("id", data[0].id);
  }
}

export async function updateImage(id: string, patch: { product_id?: string | null; colour_id?: string | null; image_type?: ImageType; caption_en?: string; caption_km?: string }): Promise<Result> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const upd: Record<string, unknown> = { ...patch };
    if ("product_id" in patch) upd.is_primary = false;
    const { error } = await supabase.from("product_images").update(upd).eq("id", id);
    if (error) return { ok: false, error: error.message };
    if (patch.product_id) await ensurePrimary(patch.product_id);
    await logActivity(supabase, user.id, "image.update", { type: "image", id }, `Updated image ${"product_id" in patch ? "(linked to product)" : ""}`, patch);
    revalidatePath("/staff/images");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function setPrimaryImage(id: string, productId: string): Promise<Result> {
  try {
    await assertRole(["admin"]);
    const supabase = await createClient();
    await supabase.from("product_images").update({ is_primary: false }).eq("product_id", productId).eq("is_primary", true);
    const { error } = await supabase.from("product_images").update({ is_primary: true }).eq("id", id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function deleteImages(ids: string[]): Promise<Result> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const { data: rows } = await supabase.from("product_images").select("id, product_id, storage_path, thumb_path, file_name").in("id", ids);
    if (!rows?.length) return { ok: true };
    const { error: sErr } = await supabase.storage.from(IMAGE_BUCKET).remove(rows.flatMap((r) => [r.storage_path, r.thumb_path]));
    if (sErr) return { ok: false, error: sErr.message };
    const { error } = await supabase.from("product_images").delete().in("id", ids);
    if (error) return { ok: false, error: error.message };
    for (const pid of new Set(rows.map((r) => r.product_id).filter(Boolean))) await ensurePrimary(pid as string);
    await logActivity(supabase, user.id, "image.delete", { type: "image" }, `Deleted ${rows.length} image(s)`, { files: rows.map((r) => r.file_name) });
    revalidatePath("/staff/images");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Swap an image's file for a newly uploaded one (keeps its links, type and order). */
export async function replaceImageFile(id: string, file: { storage_path: string; thumb_path: string; file_name: string; width: number; height: number; bytes: number }): Promise<Result> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const { data: old } = await supabase.from("product_images").select("storage_path, thumb_path").eq("id", id).single();
    const { error } = await supabase.from("product_images").update(file).eq("id", id);
    if (error) return { ok: false, error: error.message };
    if (old) await supabase.storage.from(IMAGE_BUCKET).remove([old.storage_path, old.thumb_path]);
    await logActivity(supabase, user.id, "image.replace", { type: "image", id }, `Replaced image file with ${file.file_name}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Codes of all products, used for matching file names like "PL-001_front.jpg" during bulk upload. */
export async function productCodeIndex(): Promise<{ id: string; code: string }[]> {
  await assertRole(["admin"]);
  const supabase = await createClient();
  const out: { id: string; code: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from("products").select("id, code").order("code").range(from, from + 999);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function importProducts(rows: Record<string, string>[], fileName: string): Promise<Result<{ total: number; created: number; updated: number; errors: { row: number; code: string; message: string }[] }>> {
  try {
    const user = await assertRole(["admin"]);
    if (rows.length > 5000) return { ok: false, error: "Please split the file into batches of 5,000 rows or fewer." };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("import_products", { p_rows: rows });
    if (error) return { ok: false, error: error.message };
    await logActivity(supabase, user.id, "product.import", { type: "file" }, `Imported ${fileName}: ${data.created} created, ${data.updated} updated, ${data.errors.length} errors`);
    revalidatePath("/staff/products");
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
