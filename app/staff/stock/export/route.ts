import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Download all stock as CSV (product, SKU, colour, size, branch, quantity). */
export async function GET() {
  const user = await getStaffUser();
  if (!user) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const supabase = await createClient();
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = ["product_code,sku,colour,size,branch,quantity,updated_at,source"];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("stock_export").select("*").order("sku").order("branch").range(from, from + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    for (const r of data ?? []) lines.push([r.product_code, r.sku, r.colour, r.size, r.branch, r.quantity, r.updated_at ?? "", r.source ?? ""].map(esc).join(","));
    if (!data || data.length < 1000) break;
  }
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse("\uFEFF" + lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="stock-${date}.csv"` },
  });
}
