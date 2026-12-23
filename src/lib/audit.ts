import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Role } from "@/lib/auth/roles";

/**
 * Writes an entry to the append-only audit log for things the database triggers cannot see
 * (actions done with the service-role key, where auth.uid() is empty). Never put secrets in `data`.
 */
export async function logAudit(entry: {
  actorId: string;
  actorRole: Role;
  action: string;
  table: string;
  recordId: string;
  data?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  await admin.from("audit_logs").insert({
    actor_id: entry.actorId,
    actor_role: entry.actorRole,
    action: entry.action,
    table_name: entry.table,
    record_id: entry.recordId,
    new_data: entry.data ?? null,
  });
}
