import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { canWriteIn } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { membersText, readOnlyText } from "@/config/site-data";
import { PageTitle } from "@/components/dashboard/Widgets";
import { AdmissionForm } from "@/components/members/AdmissionForm";
import { Panel } from "@/components/ui/Panel";

export const metadata: Metadata = { title: "New admission" };

/** The owner admits members from the Owner area (the Reception area is look-only for the owner). */
export default async function OwnerAdmissionPage() {
  const { profile } = await requireArea("owner");
  if (!canWriteIn(profile.role, "owner"))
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
      <AdmissionForm packages={packages} base="/owner" isOwner />
    </>
  );
}
