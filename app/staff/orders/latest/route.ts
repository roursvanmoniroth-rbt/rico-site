import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/auth";
import { getLatestOrder } from "@/lib/staff-data";

/** Polled by the staff pages to announce new web orders. */
export async function GET() {
  if (!(await getStaffUser())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json({ latest: await getLatestOrder() }, { headers: { "cache-control": "no-store" } });
}
