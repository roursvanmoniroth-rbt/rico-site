"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { KeyRound, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Notice } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { createStaff, resetStaffPassword, updateStaff } from "@/lib/actions/staff";
import type { AppRole, Branch } from "@/lib/types";

export interface StaffRow { id: string; full_name: string; email: string; phone: string; branch_id: string | null; is_active: boolean; role: AppRole }

const ROLES: { value: AppRole; label: string; help: string }[] = [
  { value: "staff", label: "Staff", help: "Search products, view photos, check availability, share." },
  { value: "stock_manager", label: "Stock Manager", help: "Everything Staff can do + update stock and import stock files." },
  { value: "admin", label: "Admin", help: "Full access: products, branches, staff, settings, reports." },
];

export function StaffManager({ rows, branches, meId }: { rows: StaffRow[]; branches: Branch[]; meId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pwFor, setPwFor] = useState<StaffRow | null>(null);
  const [form, setForm] = useState({ email: "", full_name: "", phone: "", password: "", role: "staff" as AppRole, branch_id: "" });
  const [pw, setPw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) return setError(r.error ?? "Failed");
      after?.();
      router.refresh();
    });

  return (
    <div className="space-y-4">
      <Button onClick={() => setOpen(true)}><UserPlus className="h-4 w-4" /> Add staff account</Button>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase text-ink-400">
            <tr><th className="px-3 py-2">Name</th><th className="px-3 py-2">Role</th><th className="px-3 py-2">Branch</th><th className="px-3 py-2">Status</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.map((s) => (
              <tr key={s.id} className={s.is_active ? "" : "opacity-60"}>
                <td className="px-3 py-2"><p className="font-medium">{s.full_name || "—"}{s.id === meId && <span className="ml-1 text-xs text-ink-400">(you)</span>}</p><p className="text-xs text-ink-400">{s.email}{s.phone && ` · ${s.phone}`}</p></td>
                <td className="px-3 py-2">
                  <select value={s.role} disabled={pending || s.id === meId} onChange={(e) => run(() => updateStaff(s.id, { role: e.target.value as AppRole }))} className="h-9 rounded border border-neutral-300 px-2">
                    {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2">
                  <select value={s.branch_id ?? ""} disabled={pending} onChange={(e) => run(() => updateStaff(s.id, { branch_id: e.target.value || null }))} className="h-9 rounded border border-neutral-300 px-2">
                    <option value="">— none —</option>
                    {branches.map((b) => <option key={b.id} value={b.id}>{b.code} {b.name_en}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2">{s.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Disabled</Badge>}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  <Button size="sm" variant="ghost" onClick={() => { setPw(""); setPwFor(s); }}><KeyRound className="h-4 w-4" /> Password</Button>
                  {s.id !== meId && (
                    <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => updateStaff(s.id, { is_active: !s.is_active }))}>{s.is_active ? "Disable" : "Enable"}</Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-2 text-sm sm:grid-cols-3">
        {ROLES.map((r) => <div key={r.value} className="rounded-md border border-neutral-200 bg-white p-3"><p className="font-medium">{r.label}</p><p className="text-ink-400">{r.help}</p></div>)}
      </div>

      <Dialog open={open} onClose={() => setOpen(false)} title="Add staff account">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => createStaff({ ...form, branch_id: form.branch_id || null }), () => { setOpen(false); setForm({ email: "", full_name: "", phone: "", password: "", role: "staff", branch_id: "" }); }); }}>
          <Field label="Full name"><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></Field>
          <Field label="Email (used to sign in)"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></Field>
          <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Temporary password" hint="At least 8 characters. Give it to the employee privately."><Input type="text" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} /></Field>
          <Field label="Role"><Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as AppRole })}>{ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select></Field>
          <Field label="Branch"><Select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}><option value="">— none —</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.code} {b.name_en}</option>)}</Select></Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button className="w-full" disabled={pending}>{pending ? "Creating…" : "Create account"}</Button>
        </form>
      </Dialog>

      <Dialog open={!!pwFor} onClose={() => setPwFor(null)} title={`New password for ${pwFor?.full_name || pwFor?.email}`}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (pwFor) run(() => resetStaffPassword(pwFor.id, pw), () => setPwFor(null)); }}>
          <Input type="text" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required placeholder="At least 8 characters" />
          <Button className="w-full" disabled={pending}>Set password</Button>
        </form>
      </Dialog>
    </div>
  );
}
