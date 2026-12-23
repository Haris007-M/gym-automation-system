import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { canWriteIn } from "@/lib/auth/roles";
import { canManageFrom } from "@/lib/auth/manager";
import { readOnlyText } from "@/config/site-data";
import { Panel } from "@/components/ui/Panel";
import { createClient } from "@/lib/supabase/server";
import { membersText } from "@/config/site-data";
import { PageTitle } from "@/components/dashboard/Widgets";
import { AdmissionForm } from "@/components/members/AdmissionForm";

export const metadata: Metadata = { title: "New admission" };

export default async function AdmissionPage() {
  const { profile } = await requireArea("reception");
  if (!canWriteIn(profile.role, "reception"))
    return (
      <>
        <PageTitle title={membersText.admissionTitle} text={membersText.admissionSubtitle} />
        <Panel title={readOnlyText.notice}>
          <p className="text-fg-muted">{readOnlyText.noticeText}</p>
        </Panel>
      </>
    );
  const supabase = await createClient();
  const { data } = await supabase
    .from("packages")
    .select("id, name, duration_days, price, description")
    .eq("is_active", true)
    .order("sort_order")
    .order("price");
  const packages = (data ?? []).map((p) => ({ ...p, price: Number(p.price) }));

  return (
    <>
      <PageTitle title={membersText.admissionTitle} text={membersText.admissionSubtitle} />
      <AdmissionForm packages={packages} base="/reception" isOwner={await canManageFrom(profile.role, "reception", "billing")} />
    </>
  );
}
