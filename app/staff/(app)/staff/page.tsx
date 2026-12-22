import { Notice, PageHeader } from "@/components/ui/card";
import { StaffManager, type StaffRow } from "@/components/staff/StaffManager";
import { requireStaff } from "@/lib/auth";
import { getBranches } from "@/lib/catalog";
import { adminKeyProblem } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/types";

export default async function StaffPage() {
  const me = await requireStaff(["admin"]);
  const supabase = await createClient();
  const [{ data: profiles }, { data: roles }, branches, problem] =await Promise.all([
    supabase.from("staff_profiles").select("id, full_name, email, phone, branch_id, is_active").order("full_name"),
    supabase.from("user_roles").select("user_id, role"),
    getBranches(true),
    adminKeyProblem(),
  ]);
  const roleOf = new Map((roles ?? []).map((r) => [r.user_id, r.role as AppRole]));
  const rows: StaffRow[] = (profiles ?? []).map((p) => ({ ...p, role: roleOf.get(p.id) ?? "staff" }));
  return (
    <div className="space-y-4">
      <PageHeader title="Staff Management" description="Create logins, assign roles and branches, disable former employees." />
      {problem && (
        <Notice tone="warn">New logins can’t be created from here yet. {problem} See README → Environment variables.</Notice>
      )}
      <StaffManager rows={rows} branches={branches} meId={me.id} />
    </div>
  );
}
