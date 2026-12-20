"use server";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

const TABLES = {
  categories: { fields: ["slug", "name_en", "name_km", "sort_order", "is_active"], label: "name_en", path: "/staff/categories" },
  colours: { fields: ["code", "name_en", "name_km", "hex", "sort_order"], label: "name_en", path: "/staff/colours" },
  sizes: { fields: ["label", "sort_order"], label: "label", path: "/staff/sizes" },
  branches: { fields: ["code", "name_en", "name_km", "address", "phone", "telegram", "is_active", "sort_order"], label: "name_en", path: "/staff/branches" },
} as const;
export type RefTable = keyof typeof TABLES;

function friendly(msg: string) {
  if (msg.includes("duplicate key")) return "That code/name already exists.";
  if (msg.includes("violates foreign key") || msg.includes("still referenced")) return "It is still used by products. Remove it from those products first (or deactivate it instead).";
  if (msg.includes("_check")) return "Invalid format. Codes use capital letters/numbers (colours: 2–6 letters like BLK; branches like BR-A); slugs use lowercase letters, numbers and dashes; colours need a hex like #1f2a44.";
  return msg;
}

export async function saveRow(table: RefTable, row: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await assertRole(["admin"]);
    const cfg = TABLES[table];
    const clean: Record<string, unknown> = {};
    for (const f of cfg.fields) if (f in row) clean[f] = typeof row[f] === "string" ? (row[f] as string).trim() : row[f];
    if ("code" in clean && table !== "categories") clean.code = String(clean.code).toUpperCase();
    if ("slug" in clean) clean.slug = String(clean.slug).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const supabase = await createClient();
    const id = row.id as string | undefined;
    const { error } = id ? await supabase.from(table).update(clean).eq("id", id) : await supabase.from(table).insert(clean);
    if (error) return { ok: false, error: friendly(error.message) };
    await logActivity(supabase, user.id, `${table}.${id ? "update" : "create"}`, { type: table, id }, `${id ? "Updated" : "Added"} ${table.slice(0, -1)}: ${clean[cfg.label] ?? ""}`, clean);
    revalidatePath(cfg.path);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function deleteRow(table: RefTable, id: string, label: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) return { ok: false, error: friendly(error.message) };
    await logActivity(supabase, user.id, `${table}.delete`, { type: table, id }, `Deleted ${table.slice(0, -1)}: ${label}`);
    revalidatePath(TABLES[table].path);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function setCategorySizes(categoryId: string, sizeIds: string[]): Promise<{ ok: boolean; error?: string }> {
  try {
    const user = await assertRole(["admin"]);
    const supabase = await createClient();
    const { error: dErr } = await supabase.from("category_sizes").delete().eq("category_id", categoryId);
    if (dErr) return { ok: false, error: dErr.message };
    if (sizeIds.length) {
      const { data: sizes } = await supabase.from("sizes").select("id, sort_order").in("id", sizeIds);
      const { error } = await supabase.from("category_sizes").insert((sizes ?? []).map((s) => ({ category_id: categoryId, size_id: s.id, sort_order: s.sort_order })));
      if (error) return { ok: false, error: error.message };
    }
    await logActivity(supabase, user.id, "category_sizes.update", { type: "category", id: categoryId }, `Updated size options for a category (${sizeIds.length} sizes)`);
    revalidatePath("/staff/sizes");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
