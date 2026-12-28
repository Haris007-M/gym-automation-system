import { getSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { FILE_COLUMN, FILES_BUCKET, isFileKind } from "@/lib/members/files";

/**
 * Opens a member's photo or ID document. The files are private: every request checks the login again and then hands out
 * a link that works for one minute. Row Level Security decides who may see it (staff: everyone, a member: only their own).
 */
export async function GET(_req: Request, ctx: RouteContext<"/member-files/[id]/[kind]">) {
  const none = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const { id, kind } = await ctx.params;
  if (!isFileKind(kind) || !/^[0-9a-f-]{36}$/i.test(id)) return none();
  const session = await getSession();
  if (!session || session.profile.status !== "active" || session.profile.must_change_password) return none();

  const supabase = await createClient();
  const { data } = await supabase.from("members").select("photo_path, id_document_path").eq("id", id).maybeSingle();
  const path = data?.[FILE_COLUMN[kind]];
  if (!path) return none();
  const { data: signed } = await supabase.storage.from(FILES_BUCKET).createSignedUrl(path, 60);
  if (!signed?.signedUrl) return none();
  return new Response(null, { status: 302, headers: { Location: signed.signedUrl, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
