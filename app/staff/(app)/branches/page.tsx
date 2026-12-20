import { PageHeader, Notice } from "@/components/ui/card";
import { RowEditor } from "@/components/staff/RowEditor";
import { requireStaff } from "@/lib/auth";
import { getBranches } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";

export default async function BranchesPage() {
  await requireStaff(["admin"]);
  const [rows, supabase] = await Promise.all([getBranches(true), createClient()]);
  const { data: staff } = await supabase.from("staff_profiles").select("full_name, email, branch_id, is_active");
  const assigned = (id: string) => (staff ?? []).filter((s) => s.branch_id === id && s.is_active).map((s) => s.full_name || s.email);
  return (
    <div className="space-y-4">
      <PageHeader title="Branch Management" description="Branch code is used in stock import files (column “branch”). Assign employees to a branch in Staff Management." />
      {rows.some((b) => b.name_en.startsWith("Demo")) && <Notice tone="warn">Demo branches are present. Rename them to your real branches (or deactivate them) before going live.</Notice>}
      <RowEditor table="branches" rows={rows as never} defaults={{ is_active: true, sort_order: (rows.length + 1) * 10 }}
        columns={[
          { key: "name_en", label: "Name (English)" },
          { key: "name_km", label: "Name (Khmer)", lang: "km" },
          { key: "code", label: "Code", mono: true, placeholder: "BR-A", width: "100px" },
          { key: "address", label: "Address", type: "textarea" },
          { key: "phone", label: "Phone" },
          { key: "telegram", label: "Telegram" },
          { key: "is_active", label: "Active", type: "checkbox", width: "70px" },
        ]} />
      <div className="rounded-lg border border-neutral-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold">Assigned employees</h2>
        <ul className="space-y-1 text-sm">
          {rows.map((b) => (
            <li key={b.id}><span className="font-medium">{b.code} {b.name_en}:</span> <span className="text-ink-400">{assigned(b.id).join(", ") || "—"}</span></li>
          ))}
        </ul>
      </div>
    </div>
  );
}
