import type { Metadata } from "next";
import { websiteText as t } from "@/config/site-data";
import { cleanContent } from "@/config/website";
import { requireArea } from "@/lib/auth/session";
import { getGym } from "@/lib/gym";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/dashboard/Widgets";
import { WebsiteEditor } from "@/components/website/WebsiteEditor";

export const metadata: Metadata = { title: t.title };

export default async function WebsitePage() {
  await requireArea("super-admin");
  const supabase = await createClient();
  const [gym, saved] = await Promise.all([getGym(), supabase.from("website_settings").select("content").maybeSingle()]);
  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />
      {!saved.data && <p className="mb-4 max-w-3xl rounded-control border border-warning/40 bg-warning-soft p-4 text-sm">{t.needsMigration}</p>}
      <WebsiteEditor gymName={gym.name} saved={cleanContent(saved.data?.content).content} />
    </>
  );
}
