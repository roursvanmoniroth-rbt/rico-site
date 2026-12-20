"use server";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

export interface StockEdit { variant_id: string; branch_id: string; quantity: number; expected_version: number | null }

export async function saveStock(productId: string, productCode: string, edits: StockEdit[]): Promise<{ ok: boolean; error?: string; changed?: number }> {
  try {
    const user = await assertRole(["admin", "stock_manager"]);
    if (!edits.length) return { ok: true, changed: 0 };
    if (edits.some((e) => !Number.isInteger(e.quantity) || e.quantity < 0)) return { ok: false, error: "Quantities must be whole numbers, 0 or more." };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("set_branch_stock", { p_rows: edits });
    if (error) {
      return { ok: false, error: error.message.includes("STOCK_CONFLICT") ? "Someone else changed this stock while you were editing. The table has been reloaded — please check and save again." : error.message };
    }
    await logActivity(supabase, user.id, "stock.update", { type: "product", id: productId }, `Updated stock for ${productCode} (${data} cells)`, { edits });
    revalidatePath(`/staff/products/${productId}`);
    revalidatePath("/staff/stock");
    return { ok: true, changed: Number(data) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function importStockRows(rows: Record<string, string>[], fileName: string): Promise<{ ok: boolean; error?: string; result?: { run_id: number; total: number; applied: number; failed: number } }> {
  try {
    const user = await assertRole(["admin", "stock_manager"]);
    if (rows.length > 20000) return { ok: false, error: "File too large: split it into files of 20,000 rows or fewer." };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("import_stock", { p_rows: rows, p_source: "csv_import", p_file_name: fileName });
    if (error) return { ok: false, error: error.message };
    await logActivity(supabase, user.id, "stock.import", { type: "pos_sync_run", id: data.run_id }, `Imported stock file ${fileName}: ${data.applied} applied, ${data.failed} failed`);
    revalidatePath("/staff/stock");
    return { ok: true, result: data };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
