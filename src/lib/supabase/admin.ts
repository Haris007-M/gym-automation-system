import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client: BYPASSES Row Level Security. Server-only (the "server-only" import makes the
 * build fail if a browser component ever imports this file). Use it only after the caller's role
 * has been verified, e.g. to create a login for a new receptionist or member.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set in .env.local");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
