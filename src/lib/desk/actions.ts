"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager, requireOperator } from "@/lib/auth/operator";
import { createClient } from "@/lib/supabase/server";
import { dbMessage, number, text } from "@/lib/actions-util";
import { zonedToIso } from "@/lib/utils";
import { normalizePhone } from "@/lib/phone";
import type { CheckInResult, CheckInState, FormState, RenewState, RenewResult } from "@/lib/desk/types";
import { deskText, usersText } from "@/config/site-data";

const uuid = z.string().uuid();
const phoneRe = /^[0-9+\-\s()]{5,30}$/;
const refresh = (...paths: string[]) => {
  for (const p of paths) for (const base of ["/reception", "/owner"]) revalidatePath(`${base}${p}`);
};

// ---------------------------------------------------------------------------------------------------- check-in

/**
 * Checks one member in. `code` is either the secret from the member's QR pass (a UUID, when it came from the scanner)
 * or something typed at the desk: a member ID (M-000123) or a phone number. The database decides whether the
 * member may enter and records every attempt, allowed or denied.
 */
export async function checkIn(_prev: CheckInState, formData: FormData): Promise<CheckInState> {
  const session = await requireOperator();
  if (!session) return { error: usersText.notAllowed };

  const code = text(formData, "code");
  if (code.length < 3 || code.length > 60) return { error: deskText.checkIn.codeInvalid };
  const supabase = await createClient();

  let args: { p_qr_token?: string; p_member_id?: string; p_method: "qr" | "manual" };
  if (text(formData, "source") === "qr") {
    if (!uuid.safeParse(code).success) return { error: deskText.checkIn.badQr };
    args = { p_qr_token: code, p_method: "qr" };
  } else {
    const isCode = /^m-?\d{1,9}$/i.test(code);
    const query = supabase.from("members").select("id, is_archived");
    const { data, error } = isCode
      ? await query.eq("member_code", `M-${code.replace(/\D/g, "").padStart(6, "0")}`).limit(2)
      : phoneRe.test(code)
        ? await query.eq("phone_key", normalizePhone(code)).limit(20)
        : { data: null, error: null };
    if (error || !data) return { error: deskText.checkIn.codeInvalid };
    if (data.length === 0) return { error: deskText.checkIn.notFound };
    const live = data.filter((m) => !m.is_archived); // an archived member may have had the same number
    const matches = live.length ? live : data;
    if (matches.length > 1) return { error: deskText.checkIn.ambiguous };
    args = { p_member_id: matches[0].id, p_method: "manual" };
  }

  const { data, error } = await supabase.rpc("check_in_member", args);
  if (error || !data) return { error: error ? dbMessage(error, usersText.generic) : usersText.generic };
  refresh("", "/check-in");
  return { result: data as CheckInResult, at: Date.now() };
}

// ---------------------------------------------------------------------------------------------------- renewal

const renewSchema = z.object({
  memberId: uuid,
  packageId: z.string().uuid(deskText.renew.packageRequired),
  discount: z.number().min(0, deskText.amountInvalid).max(10_000_000),
  payNow: z.enum(["now", "later"]),
  payAmount: z.number().min(0).max(10_000_000),
  method: z.enum(["cash", "bank_transfer", "card", "other"]),
  reference: z.string().max(120),
});

export async function renewMembership(_prev: RenewState, formData: FormData): Promise<RenewState> {
  const session = await requireOperator();
  if (!session) return { error: usersText.notAllowed };
  const parsed = renewSchema.safeParse({
    memberId: text(formData, "memberId"),
    packageId: text(formData, "packageId"),
    discount: number(formData, "discount"),
    payNow: text(formData, "payNow") === "now" ? "now" : "later",
    payAmount: number(formData, "payAmount"),
    method: text(formData, "method") || "cash",
    reference: text(formData, "reference"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? usersText.generic };
  const d = parsed.data;
  if (Number.isNaN(d.discount) || Number.isNaN(d.payAmount)) return { error: deskText.amountInvalid };
  if (d.payNow === "now" && d.payAmount <= 0) return { error: deskText.renew.payAmountRequired };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("renew_membership", {
    p_member_id: d.memberId,
    p_package_id: d.packageId,
    p_discount: d.discount,
    p_pay_amount: d.payNow === "now" ? d.payAmount : undefined,
    p_method: d.method,
    p_reference: d.reference || undefined,
  });
  if (error || !data) return { error: error ? dbMessage(error, usersText.generic) : usersText.generic };
  refresh("", `/members/${d.memberId}`, "/members", "/payments");
  return { result: data as RenewResult };
}

// ---------------------------------------------------------------------------------------------------- invoices

const invoiceSchema = z.object({
  memberCode: z.string().regex(/^m-?\d{1,9}$/i, deskText.invoices.memberCodeInvalid),
  description: z.string().min(2, deskText.invoices.descriptionRequired).max(300),
  amount: z.number().positive(deskText.amountInvalid).max(10_000_000),
  dueDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  notes: z.string().max(1000),
});

/** A one-off invoice for an existing member (personal training, locker, merchandise …). */
export async function createInvoice(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireOperator();
  if (!session) return { error: usersText.notAllowed };
  const parsed = invoiceSchema.safeParse({
    memberCode: text(formData, "memberCode"),
    description: text(formData, "description"),
    amount: number(formData, "amount"),
    dueDate: text(formData, "dueDate"),
    notes: text(formData, "notes"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? usersText.generic };
  const d = parsed.data;
  if (Number.isNaN(d.amount)) return { error: deskText.amountInvalid };

  const supabase = await createClient();
  const { data: member } = await supabase
    .from("members")
    .select("id, full_name")
    .eq("member_code", `M-${d.memberCode.replace(/\D/g, "").padStart(6, "0")}`)
    .maybeSingle();
  if (!member) return { error: deskText.checkIn.notFound };

  const { data: inv, error } = await supabase
    .from("invoices")
    .insert({ member_id: member.id, description: d.description, amount: d.amount, due_date: d.dueDate || null, notes: d.notes || null })
    .select("invoice_no")
    .single();
  if (error) return { error: dbMessage(error, usersText.generic) };
  refresh("", "/payments", `/members/${member.id}`);
  return { ok: deskText.invoices.created(inv.invoice_no, member.full_name), at: Date.now() };
}

/** Owner only. The database also refuses invoices that already have payments. */
export async function voidInvoice(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireManager("billing");
  const id = uuid.safeParse(text(formData, "invoiceId"));
  if (!session || !id.success) return { error: usersText.notAllowed };
  const supabase = await createClient();
  const { data, error } = await supabase.from("invoices").update({ status: "void" }).eq("id", id.data).select("member_id");
  if (error) return { error: dbMessage(error, usersText.generic) };
  if (!data?.length) return { error: usersText.notAllowed };
  refresh("", "/payments", "/members", `/members/${data[0].member_id}`);
  return { ok: deskText.invoices.voided, at: Date.now() };
}

// ---------------------------------------------------------------------------------------------------- visitors

const visitorSchema = z.object({
  fullName: z.string().min(2, usersText.nameRequired).max(120),
  phone: z.string().regex(phoneRe, usersText.phoneInvalid),
  email: z.union([z.literal(""), z.string().email(usersText.emailInvalid).max(254)]),
  kind: z.enum(["walk_in", "trial", "tour"]),
  source: z.string().max(80),
  goals: z.string().max(1000),
  scheduledAt: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)]),
  notes: z.string().max(2000),
});

export async function addVisitor(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireOperator();
  if (!session) return { error: usersText.notAllowed };
  const parsed = visitorSchema.safeParse({
    fullName: text(formData, "fullName"),
    phone: text(formData, "phone"),
    email: text(formData, "email").toLowerCase(),
    kind: text(formData, "kind") || "walk_in",
    source: text(formData, "source"),
    goals: text(formData, "goals"),
    scheduledAt: text(formData, "scheduledAt"),
    notes: text(formData, "notes"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? usersText.generic };
  const d = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("visitors").insert({
    full_name: d.fullName,
    phone: d.phone,
    email: d.email || null,
    kind: d.kind,
    status: d.scheduledAt ? "booked" : "new",
    source: d.source || null,
    goals: d.goals || null,
    scheduled_at: d.scheduledAt ? zonedToIso(d.scheduledAt) : null, // typed in the gym's own time zone
    notes: d.notes || null,
  });
  if (error) return { error: dbMessage(error, usersText.generic) };
  refresh("/visitors");
  return { ok: deskText.visitors.saved, at: Date.now() };
}

const visitorStatus = z.enum(["new", "booked", "attended", "no_show", "converted", "not_interested"]);
export async function setVisitorStatus(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireOperator();
  const id = uuid.safeParse(text(formData, "visitorId"));
  const status = visitorStatus.safeParse(text(formData, "status"));
  if (!session || !id.success || !status.success) return { error: usersText.notAllowed };
  const supabase = await createClient();
  const { error } = await supabase.from("visitors").update({ status: status.data }).eq("id", id.data);
  if (error) return { error: dbMessage(error, usersText.generic) };
  refresh("/visitors");
  return { ok: deskText.visitors.updated, at: Date.now() };
}
