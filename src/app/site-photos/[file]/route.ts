import { createAdminClient } from "@/lib/supabase/admin";
import { PHOTO_BUCKET, PHOTO_FILE, PHOTO_TYPES } from "@/lib/website/photos";

/** A photo uploaded in the website editor. Every upload gets a new name, so browsers may keep it for good. */
export async function GET(_req: Request, ctx: RouteContext<"/site-photos/[file]">) {
  const { file } = await ctx.params;
  const type = Object.entries(PHOTO_TYPES).find(([, ext]) => file.endsWith(`.${ext}`))?.[0];
  const none = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!type || !PHOTO_FILE.test(file)) return none();
  try {
    const { data } = await createAdminClient().storage.from(PHOTO_BUCKET).download(file);
    if (!data) return none();
    return new Response(await data.arrayBuffer(), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return none();
  }
}
