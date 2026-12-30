import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { cleanContent, type SiteContent } from "@/config/website";
import { createAdminClient } from "@/lib/supabase/admin";

export const WEBSITE_TAG = "website";

/**
 * What the super admin saved under Website. Everyone may see it (it is the public page), so it is read on the server with
 * the service key. An error is thrown instead of returned: a failed read must not be cached.
 */
const load = unstable_cache(
  async () => {
    const { data, error } = await createAdminClient().from("website_settings").select("content").maybeSingle();
    if (error) throw new Error(error.message);
    return (data?.content ?? {}) as unknown;
  },
  ["website"],
  { tags: [WEBSITE_TAG], revalidate: 300 },
);

/** Texts, photos and colours of the website. Without a database (or before migration 0010) the originals are shown. */
export const getSite = cache(async (): Promise<SiteContent> => {
  let saved: unknown = {};
  try {
    saved = await load();
  } catch {
    /* fall back to the originals */
  }
  return cleanContent(saved).content;
});
