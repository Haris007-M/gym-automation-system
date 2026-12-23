"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVerifiedSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { dbMessage, text } from "@/lib/actions-util";
import type { FormState } from "@/lib/desk/types";
import { memberPortalText, usersText } from "@/config/site-data";

/** A member asks the gym to renew or cancel. Only the owner can decide; the member can have one open request per kind. */
export async function requestChange(_prev: FormState, formData: FormData): Promise<FormState> {
  const s = await getVerifiedSession();
  if (!s || s.profile.status !== "active" || s.profile.must_change_password || s.profile.role !== "member") return { error: usersText.notAllowed };
  const type = z.enum(["renewal", "cancellation"]).safeParse(text(formData, "type"));
  const reason = text(formData, "reason").slice(0, 1000);
  if (!type.success) return { error: usersText.notAllowed };

  const supabase = await createClient();
  const { data: member } = await supabase.from("members").select("id").maybeSingle(); // RLS: only their own row
  if (!member) return { error: usersText.notAllowed };

  const { data: open } = await supabase.from("membership_requests").select("id").eq("member_id", member.id).eq("type", type.data).eq("status", "pending").limit(1);
  if (open?.length) return { error: memberPortalText.requestOpen };

  const { data: ms } = await supabase
    .from("memberships")
    .select("id")
    .eq("member_id", member.id)
    .in("status", ["active", "pending", "suspended"])
    .order("end_date", { ascending: false, nullsFirst: false })
    .limit(1);

  const { error } = await supabase.from("membership_requests").insert({ member_id: member.id, membership_id: ms?.[0]?.id ?? null, type: type.data, reason: reason || null });
  if (error) return { error: dbMessage(error, usersText.generic) };
  revalidatePath("/member/membership");
  revalidatePath("/owner/requests");
  return { ok: memberPortalText.requestSent, at: Date.now() };
}
