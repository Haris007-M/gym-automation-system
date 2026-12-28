"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager, requireOperator } from "@/lib/auth/operator";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbMessage, text } from "@/lib/actions-util";
import { FILE_COLUMN, FILES_BUCKET, MAX_FILE_BYTES, filePath, isFileKind, sniffType } from "@/lib/members/files";
import type { FormState } from "@/lib/desk/types";
import { careText, membersText, usersText } from "@/config/site-data";

/** Looking after an existing member: details, archive, QR pass, membership pause, photo and ID. The database re-checks every rule. */
const uuid = z.string().uuid();
const phone = z.string().regex(/^[0-9+\-\s()]{5,30}$/, membersText.phoneInvalid);

const refresh = (memberId: string) => {
  for (const base of ["/reception", "/owner"]) for (const p of ["", "/members", `/members/${memberId}`, `/members/${memberId}/card`, "/payments"]) revalidatePath(`${base}${p}`);
};

const detailsSchema = z.object({
  memberId: uuid,
  fullName: z.string().min(2, membersText.nameRequired).max(120),
  phone,
  email: z.union([z.literal(""), z.string().email(membersText.emailInvalid).max(254)]),
  gender: z.enum(["", "male", "female", "other"]),
  dateOfBirth: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, membersText.dobInvalid)]),
  address: z.string().max(500),
  emergencyName: z.string().max(120),
  emergencyPhone: z.union([z.literal(""), phone]),
  goals: z.string().max(1000),
  notes: z.string().max(2000),
});

export async function updateMember(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireOperator();
  if (!session) return { error: usersText.notAllowed };
  const field = (k: string) => text(formData, k);
  const parsed = detailsSchema.safeParse({
    memberId: field("memberId"),
    fullName: field("fullName"),
    phone: field("phone"),
    email: field("email").toLowerCase(),
    gender: field("gender"),
    dateOfBirth: field("dateOfBirth"),
    address: field("address"),
    emergencyName: field("emergencyName"),
    emergencyPhone: field("emergencyPhone"),
    goals: field("goals"),
    notes: field("notes"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? usersText.generic };
  const d = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("members")
    .update({
      full_name: d.fullName,
      phone: d.phone,
      email: d.email || null,
      gender: d.gender || null,
      date_of_birth: d.dateOfBirth || null,
      address: d.address || null,
      emergency_contact_name: d.emergencyName || null,
      emergency_contact_phone: d.emergencyPhone || null,
      fitness_goals: d.goals || null,
      notes: d.notes || null,
    })
    .eq("id", d.memberId)
    .select("profile_id")
    .maybeSingle();
  if (error) return { error: dbMessage(error, usersText.generic) };
  if (!data) return { error: usersText.notAllowed };

  // the member app greets people with the name on their login: keep it equal (never touches a staff login)
  if (data.profile_id) {
    await createAdminClient().from("profiles").update({ full_name: d.fullName, phone: d.phone }).eq("id", data.profile_id).eq("role", "member");
  }
  refresh(d.memberId);
  redirect(`${session.profile.role === "gym_owner" ? "/owner" : "/reception"}/members/${d.memberId}`);
}

/** Archive = hidden from the lists and refused at the door; every record stays. The same button brings the member back. */
export async function setMemberArchived(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireOperator();
  const id = uuid.safeParse(text(formData, "memberId"));
  if (!session || !id.success) return { error: usersText.notAllowed };
  const archive = text(formData, "archive") === "1";
  const supabase = await createClient();
  const { data, error } = await supabase.from("members").update({ is_archived: archive }).eq("id", id.data).select("id");
  if (error) return { error: dbMessage(error, usersText.generic) };
  if (!data?.length) return { error: usersText.notAllowed };
  refresh(id.data);
  return { ok: archive ? careText.archived : careText.restored, at: Date.now() };
}

export async function issueNewPass(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireOperator();
  const id = uuid.safeParse(text(formData, "memberId"));
  if (!session || !id.success) return { error: usersText.notAllowed };
  const supabase = await createClient();
  const { error } = await supabase.rpc("rotate_qr_token", { p_member_id: id.data });
  if (error) return { error: dbMessage(error, usersText.generic) };
  refresh(id.data);
  return { ok: careText.passIssued, at: Date.now() };
}

/** Owner, or a receptionist with the "Invoice & discount controls" switch. */
export async function setMembershipPaused(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireManager("billing");
  const id = uuid.safeParse(text(formData, "membershipId"));
  if (!session || !id.success) return { error: usersText.notAllowed };
  const pause = text(formData, "pause") === "1";
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("memberships")
    .update({ status: pause ? "suspended" : "active" })
    .eq("id", id.data)
    .eq("status", pause ? "active" : "suspended")
    .select("member_id");
  if (error) return { error: dbMessage(error, usersText.generic) };
  if (!data?.length) return { error: careText.changedMeanwhile };
  refresh(data[0].member_id);
  return { ok: pause ? careText.suspended : careText.resumed, at: Date.now() };
}

export async function uploadMemberFile(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireOperator();
  const id = uuid.safeParse(text(formData, "memberId"));
  const kind = text(formData, "kind");
  const file = formData.get("file");
  if (!session || !id.success || !isFileKind(kind)) return { error: usersText.notAllowed };
  if (!(file instanceof File) || file.size === 0) return { error: careText.fileMissing };
  if (file.size > MAX_FILE_BYTES) return { error: careText.fileTooBig };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffType(bytes);
  if (!type || (kind === "photo" && type === "application/pdf")) return { error: careText.fileType };

  const supabase = await createClient(); // the caller's own rights: Row Level Security applies to the file too
  const { data: member } = await supabase.from("members").select("id").eq("id", id.data).maybeSingle();
  if (!member) return { error: usersText.notAllowed };
  const path = filePath(id.data, kind);
  const { error: uploadError } = await supabase.storage.from(FILES_BUCKET).upload(path, bytes, { contentType: type, upsert: true, cacheControl: "0" });
  if (uploadError) return { error: careText.uploadFailed };
  const { data, error } = await supabase.from("members").update({ [FILE_COLUMN[kind]]: path }).eq("id", id.data).select("id");
  if (error || !data?.length) return { error: error ? dbMessage(error, usersText.generic) : usersText.notAllowed };
  refresh(id.data);
  return { ok: careText.fileSaved, at: Date.now() };
}
