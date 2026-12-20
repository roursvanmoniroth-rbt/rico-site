import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Record an important action in the activity log (best-effort; never blocks the action). */
export async function logActivity(
  supabase: SupabaseClient,
  actorId: string,
  action: string,
  entity: { type: string; id?: string | number },
  summary: string,
  details: Record<string, unknown> = {},
) {
  await supabase.from("activity_logs").insert({
    actor_id: actorId,
    action,
    entity_type: entity.type,
    entity_id: entity.id ? String(entity.id) : "",
    summary,
    details,
  });
}
