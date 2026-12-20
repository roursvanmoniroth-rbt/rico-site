"use server";
import { revalidatePath } from "next/cache";
import { assertRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logActivity } from "@/lib/activity";
import type { AppRole } from "@/lib/types";

type R = { ok: boolean; error?: string };

export async function createStaff(input: { email: string; full_name: string; phone: string; password: string; role: AppRole; branch_id: string | null }): Promise<R> {
  try {
    const me = await assertRole(["admin"]);
    if (input.password.length < 8) return { ok: false, error: "Temporary password must be at least 8 characters." };
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({ email: input.email.trim(), password: input.password, email_confirm: true, user_metadata: { full_name: input.full_name } });
    if (error || !data.user) return { ok: false, error: error?.message ?? "Could not create login" };
    const id = data.user.id;
    const { error: pErr } = await admin.from("staff_profiles").insert({ id, full_name: input.full_name.trim(), email: input.email.trim(), phone: input.phone.trim(), branch_id: input.branch_id || null });
    const { error: rErr } = await admin.from("user_roles").insert({ user_id: id, role: input.role });
    if (pErr || rErr) {
      await admin.auth.admin.deleteUser(id);
      return { ok: false, error: (pErr ?? rErr)!.message };
    }
    const supabase = await createClient();
    await logActivity(supabase, me.id, "staff.create", { type: "user", id }, `Created staff account ${input.email} (${input.role})`);
    revalidatePath("/staff/staff");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function updateStaff(id: string, patch: { full_name?: string; phone?: string; role?: AppRole; branch_id?: string | null; is_active?: boolean }): Promise<R> {
  try {
    const me = await assertRole(["admin"]);
    if (id === me.id && (patch.role && patch.role !== "admin" || patch.is_active === false)) {
      return { ok: false, error: "You can’t remove your own admin access. Ask another admin." };
    }
    const supabase = await createClient();
    const { role, ...profile } = patch;
    if (Object.keys(profile).length) {
      const { error } = await supabase.from("staff_profiles").update(profile).eq("id", id);
      if (error) return { ok: false, error: error.message };
    }
    if (role) {
      const { error } = await supabase.from("user_roles").upsert({ user_id: id, role });
      if (error) return { ok: false, error: error.message };
    }
    if (patch.is_active === false) {
      // Also block sign-in at the auth level
      await createAdminClient().auth.admin.updateUserById(id, { ban_duration: "876000h" });
    } else if (patch.is_active === true) {
      await createAdminClient().auth.admin.updateUserById(id, { ban_duration: "none" });
    }
    await logActivity(supabase, me.id, "staff.update", { type: "user", id }, `Updated staff account`, patch);
    revalidatePath("/staff/staff");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function resetStaffPassword(id: string, password: string): Promise<R> {
  try {
    const me = await assertRole(["admin"]);
    if (password.length < 8) return { ok: false, error: "Password must be at least 8 characters." };
    const { error } = await createAdminClient().auth.admin.updateUserById(id, { password });
    if (error) return { ok: false, error: error.message };
    const supabase = await createClient();
    await logActivity(supabase, me.id, "staff.password_reset", { type: "user", id }, "Reset a staff password");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
