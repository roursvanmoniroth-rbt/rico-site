import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/types";

export interface StaffUser {
  id: string;
  email: string;
  full_name: string;
  role: AppRole;
  branch_id: string | null;
}

/** The signed-in, active staff member — or null. Cached per request. */
export const getStaffUser = cache(async (): Promise<StaffUser | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const [{ data: profile }, { data: role }] = await Promise.all([
    supabase.from("staff_profiles").select("full_name, branch_id, is_active, email").eq("id", auth.user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", auth.user.id).maybeSingle(),
  ]);
  if (!profile || !profile.is_active || !role) return null;
  return {
    id: auth.user.id,
    email: auth.user.email ?? profile.email ?? "",
    full_name: profile.full_name || auth.user.email || "",
    role: role.role as AppRole,
    branch_id: profile.branch_id,
  };
});

/** For pages: redirect away if not signed in / not allowed. */
export async function requireStaff(roles?: AppRole[]): Promise<StaffUser> {
  const user = await getStaffUser();
  if (!user) redirect("/staff/login?error=not_staff");
  if (roles && !roles.includes(user.role)) redirect("/staff?error=forbidden");
  return user;
}

/** For server actions: throw instead of redirect. */
export async function assertRole(roles: AppRole[]): Promise<StaffUser> {
  const user = await getStaffUser();
  if (!user || !roles.includes(user.role)) throw new Error("You do not have permission to do this.");
  return user;
}

export const can = {
  manageProducts: (r: AppRole) => r === "admin",
  manageStock: (r: AppRole) => r === "admin" || r === "stock_manager",
  manageSettings: (r: AppRole) => r === "admin",
};
