import { Notice, PageHeader } from "@/components/ui/card";
import { StaffManager, type StaffRow } from "@/components/staff/StaffManager";
import { requireStaff } from "@/lib/auth";
import { getBranches } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/types";

export default async function StaffPage() {
  const me = await requireStaff(["admin"]);
  const supabase = await createClient();
  const [{ data: profiles }, { data: roles }, branches] = await Promise.all([
    supabase.from("staff_profiles").select("id, full_name, email, phone, branch_id, is_active").order("full_name"),
    supabase.from("user_roles").select("user_id, role"),
    getBranches(true),
  ]);
  const roleOf = new Map((roles ?? []).map((r) => [r.user_id, r.role as AppRole]));
  const rows: StaffRow[] = (profiles ?? []).map((p) => ({ ...p, role: roleOf.get(p.id) ?? "staff" }));
  return (
    <div className="space-y-4">
      <PageHeader title="Staff Management" description="Create logins, assign roles and branches, disable former employees." />
      {!process.env.SUPABASE_SERVICE_ROLE_KEY && (
        <Notice tone="warn">SUPABASE_SERVICE_ROLE_KEY is not set on the server, so new logins can’t be created from here yet. See README → Environment variables.</Notice>
      )}
      <StaffManager rows={rows} branches={branches} meId={me.id} />
    </div>
  );
}
