import { createClient } from "@/lib/supabase/server";
import { settingsText } from "@/config/site-data";
import { PageTitle } from "@/components/dashboard/Widgets";
import { Panel } from "@/components/ui/Panel";
import { SettingsForm } from "@/components/settings/SettingsForm";

export async function SettingsView() {
  const supabase = await createClient();
  const cols = "name, phone, email, address, timezone, renewal_reminder_days";
  let { data } = await supabase.from("gym_settings").select(`${cols}, receptionist_access`).maybeSingle();
  if (!data) {
    // the switch column does not exist until migration 0008 has been run: still show the rest of the settings
    const old = await supabase.from("gym_settings").select(cols).maybeSingle();
    data = old.data ? { ...old.data, receptionist_access: null } : null;
  }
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
