import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";

/**
 * Service-role client. Bypasses RLS — use ONLY inside admin-checked server actions
 * (creating / disabling staff logins). Never import from client components.
 */
export function createAdminClient() {
  // SERVICE_ROLE is the name this key was given when the project was set up on Vercel
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set. It is required to manage staff accounts.");
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Whether staff logins can be managed: null when the key works, otherwise the reason. */
export async function adminKeyProblem(): Promise<string | null> {
  try {
    const { error } = await createAdminClient().auth.admin.listUsers({ page: 1, perPage: 1 });
    return error ? `The database refused the service role key: ${error.message}.` : null;
  } catch (e) {
    return (e as Error).message;
  }
}
