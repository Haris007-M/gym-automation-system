import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";
import { areaOfBase, canWriteIn } from "@/lib/auth/roles";
import { careText } from "@/config/site-data";
import { todayInGym } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/Widgets";
import { Panel } from "@/components/ui/Panel";
import { MemberEditForm, type EditableMember } from "@/components/members/MemberEditForm";

/** "Edit details" page of one member. `base` is "/owner" or "/reception"; people who may only look are sent back. */
export async function MemberEdit({ base, id }: { base: string; id: string }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const session = await getSession();
  if (!session || !canWriteIn(session.profile.role, areaOfBase(base))) redirect(`${base}/members/${id}`);
  const supabase = await createClient();
  const { data: member } = await supabase
    .from("members")
    .select("id, member_code, profile_id, full_name, phone, email, gender, date_of_birth, address, emergency_contact_name, emergency_contact_phone, fitness_goals, notes")
    .eq("id", id)
    .maybeSingle<EditableMember & { member_code: string }>();
  if (!member) notFound();
  return (
    <>
      <PageTitle title={careText.editTitle} text={`${member.full_name} · ${member.member_code}`} />
      <Panel className="max-w-3xl">
        <MemberEditForm member={member} backHref={`${base}/members/${id}`} today={todayInGym()} />
      </Panel>
    </>
  );
}
