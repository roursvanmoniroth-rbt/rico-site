import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Health check + keep-alive. Called once a day by Vercel Cron (see vercel.json)
 * so the free Supabase database is never paused for inactivity.
 */
export async function GET() {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { count, error } = await supabase.from("categories").select("id", { count: "exact", head: true });
  if (error) return NextResponse.json({ ok: false }, { status: 503 });
  return NextResponse.json({ ok: true, categories: count, at: new Date().toISOString() });
}
