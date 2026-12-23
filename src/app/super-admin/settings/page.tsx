import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { settingsText } from "@/config/site-data";
import { PageTitle } from "@/components/dashboard/Widgets";
import { Panel } from "@/components/ui/Panel";
import { SettingsForm } from "@/components/settings/SettingsForm";

export const metadata: Metadata = { title: "Gym settings" };

export default async function SettingsPage() {
  await requireArea("super-admin");
  const supabase = await createClient();
  const { data } = await supabase.from("gym_settings").select("name, phone, email, address, timezone, renewal_reminder_days").maybeSingle();
  return (
    <>
      <PageTitle title={settingsText.title} text={settingsText.subtitle} />
      <Panel className="max-w-3xl">
        {data ? <SettingsForm settings={data} /> : <p className="text-fg-muted">Settings could not be loaded.</p>}
      </Panel>
      <p className="mt-4 max-w-3xl text-sm text-fg-muted">{settingsText.note}</p>
    </>
  );
}
