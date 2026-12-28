import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** The logged-in member's own row (Row Level Security lets a member see only that one). Memoised per request. */
export const getMyMember = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("members").select("id, member_code, full_name, qr_token, photo_path, updated_at").maybeSingle();
  return data;
});
