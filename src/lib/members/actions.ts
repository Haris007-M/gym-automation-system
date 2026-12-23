"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOperator } from "@/lib/auth/operator";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateTempPassword } from "@/lib/security/password";
import { logAudit } from "@/lib/audit";
import { provisionMemberLogin } from "@/lib/members/login";
import type { AdmissionResult, AdmissionState, LoginState, PaymentState } from "@/lib/members/types";
import { membersText, usersText } from "@/config/site-data";

/** Receptionists and owners only (the super admin is read-only here); active; past the temporary-password step. */
const requireStaff = requireOperator;

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
};
const number = (fd: FormData, key: string) => {
  const v = text(fd, key);
  return v === "" ? 0 : Number(v);
};

const phone = z.string().regex(/^[0-9+\-\s()]{5,30}$/, membersText.phoneInvalid);
const admissionSchema = z.object({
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
  packageId: z.string().uuid(membersText.packageRequired),
  discount: z.number().min(0, membersText.amountInvalid).max(10_000_000),
  payNow: z.enum(["now", "later"]),
  payAmount: z.number().min(0).max(10_000_000),
  method: z.enum(["cash", "bank_transfer", "card", "other"]),
  reference: z.string().max(120),
});

// database messages that are written for people (rules of the gym), safe to show as they are
const showable = new Set(["23505", "23514", "42501", "23503"]);

export async function admitMember(_prev: AdmissionState, formData: FormData): Promise<AdmissionState> {
  const session = await requireStaff();
  if (!session) return { error: usersText.notAllowed };

  const parsed = admissionSchema.safeParse({
    fullName: text(formData, "fullName"),
    phone: text(formData, "phone"),
    email: text(formData, "email").toLowerCase(),
    gender: text(formData, "gender"),
    dateOfBirth: text(formData, "dateOfBirth"),
    address: text(formData, "address"),
    emergencyName: text(formData, "emergencyName"),
    emergencyPhone: text(formData, "emergencyPhone"),
    goals: text(formData, "goals"),
    notes: text(formData, "notes"),
    packageId: text(formData, "packageId"),
    discount: number(formData, "discount"),
    payNow: text(formData, "payNow") === "later" ? "later" : "now",
    payAmount: number(formData, "payAmount"),
    method: text(formData, "method") || "cash",
    reference: text(formData, "reference"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? usersText.generic };
  const d = parsed.data;
  if (Number.isNaN(d.discount) || Number.isNaN(d.payAmount)) return { error: membersText.amountInvalid };
  if (text(formData, "terms") !== "on") return { error: membersText.termsRequired };
  const wantsLogin = text(formData, "createLogin") === "on";
  if (wantsLogin && !d.email) return { error: membersText.loginNeedsEmail };
  if (d.payNow === "now" && d.payAmount <= 0) return { error: membersText.payAmountRequired };

  // everything below is ONE database transaction, run with the receptionist's own permissions
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admit_member", {
    p_full_name: d.fullName,
    p_phone: d.phone,
    p_email: d.email || null,
    p_gender: d.gender || null,
    p_date_of_birth: d.dateOfBirth || null,
    p_address: d.address || null,
    p_emergency_name: d.emergencyName || null,
    p_emergency_phone: d.emergencyPhone || null,
    p_goals: d.goals || null,
    p_notes: d.notes || null,
    p_terms_accepted: true,
    p_package_id: d.packageId,
    p_discount: d.discount,
    p_pay_amount: d.payNow === "now" ? d.payAmount : null,
    p_method: d.method,
    p_reference: d.reference || null,
  });
  if (error || !data) return { error: error && showable.has(error.code) ? error.message : usersText.generic };
  const result = data as AdmissionResult;

  const state: AdmissionState = { result, memberName: d.fullName };
  if (wantsLogin) {
    const login = await provisionMemberLogin({
      memberId: result.member_id,
      fullName: d.fullName,
      email: d.email,
      phone: d.phone,
      actor: { id: session.userId, role: session.profile.role },
    });
    if (login.credentials) state.credentials = login.credentials;
    else state.loginError = login.error;
  }

  for (const p of ["/reception", "/owner", "/reception/members", "/owner/members"]) revalidatePath(p);
  return state;
}

const idOnly = z.string().uuid();

/** Records money received at the desk. The database refuses over-payment, voided invoices and edits. */
export async function recordPayment(_prev: PaymentState, formData: FormData): Promise<PaymentState> {
  const session = await requireStaff();
  if (!session) return { error: usersText.notAllowed };

  const parsed = z
    .object({
      invoiceId: idOnly,
      memberId: idOnly,
      amount: z.number().positive(membersText.amountInvalid).max(10_000_000),
      method: z.enum(["cash", "bank_transfer", "card", "other"]),
      reference: z.string().max(120),
    })
    .safeParse({
      invoiceId: text(formData, "invoiceId"),
      memberId: text(formData, "memberId"),
      amount: number(formData, "amount"),
      method: text(formData, "method") || "cash",
      reference: text(formData, "reference"),
    });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? usersText.generic };

  const supabase = await createClient();
  const { error } = await supabase.from("payments").insert({
    invoice_id: parsed.data.invoiceId,
    amount: parsed.data.amount,
    method: parsed.data.method,
    reference: parsed.data.reference || null,
  });
  if (error) return { error: showable.has(error.code) ? error.message : usersText.generic };

  for (const base of ["/reception", "/owner"]) revalidatePath(`${base}/members/${parsed.data.memberId}`);
  for (const p of ["/reception", "/owner", "/reception/members", "/owner/members"]) revalidatePath(p);
  return { ok: membersText.paymentSaved };
}

/** Portal login for a member who was admitted without one. */
export async function createMemberLogin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const session = await requireStaff();
  const memberId = idOnly.safeParse(text(formData, "memberId"));
  const email = z.string().email(membersText.emailInvalid).max(254).safeParse(text(formData, "email").toLowerCase());
  if (!session || !memberId.success) return { error: usersText.notAllowed };
  if (!email.success) return { error: membersText.emailInvalid };

  const supabase = await createClient();
  const { data: member } = await supabase.from("members").select("id, full_name, phone, profile_id").eq("id", memberId.data).maybeSingle();
  if (!member) return { error: usersText.notAllowed };
  if (member.profile_id) return { error: membersText.alreadyHasLogin };

  const login = await provisionMemberLogin({
    memberId: member.id,
    fullName: member.full_name,
    email: email.data,
    phone: member.phone,
    actor: { id: session.userId, role: session.profile.role },
  });
  for (const base of ["/reception", "/owner"]) revalidatePath(`${base}/members/${member.id}`);
  return login;
}

/** New temporary password for a member's login (they must change it at the next sign-in). */
export async function resetMemberPassword(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const session = await requireStaff();
  const memberId = idOnly.safeParse(text(formData, "memberId"));
  if (!session || !memberId.success) return { error: usersText.notAllowed };

  const supabase = await createClient();
  const { data: member } = await supabase.from("members").select("id, full_name, email, profile_id").eq("id", memberId.data).maybeSingle();
  if (!member?.profile_id) return { error: usersText.notAllowed };

  const admin = createAdminClient();
  // never touch a staff login, even if a member row were linked to one by mistake
  const { data: profile } = await admin.from("profiles").select("id, role, email").eq("id", member.profile_id).maybeSingle();
  if (!profile || profile.role !== "member") return { error: usersText.notAllowed };

  const tempPassword = generateTempPassword();
  const { error } = await admin.auth.admin.updateUserById(profile.id, { password: tempPassword });
  if (error) return { error: usersText.generic };
  const { error: flagError } = await admin.from("profiles").update({ must_change_password: true }).eq("id", profile.id);
  if (flagError) return { error: usersText.generic };

  await logAudit({
    actorId: session.userId,
    actorRole: session.profile.role,
    action: "RESET_PASSWORD",
    table: "profiles",
    recordId: profile.id,
    data: { email: profile.email, member_id: member.id },
  });
  return { credentials: { name: member.full_name, email: profile.email ?? member.email ?? "", role: "member", tempPassword } };
}
