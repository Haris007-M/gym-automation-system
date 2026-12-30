"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { landing } from "@/config/site-data";
import { text } from "@/lib/actions-util";
import { allowAttempt } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

export type EnquiryState = { error?: string; field?: "fullName" | "phone" | "email"; ok?: boolean };

const t = landing.form;
const schema = z.object({
  fullName: z.string().min(2, t.nameError).max(120, t.nameError),
  phone: z
    .string()
    .regex(/^[0-9+\-\s()]{7,30}$/, t.phoneError)
    .refine((v) => v.replace(/\D/g, "").length >= 7, t.phoneError),
  email: z.union([z.literal(""), z.string().email(t.emailError).max(254, t.emailError)]),
});

/**
 * "Claim your pass" on the website. Anyone can send it without logging in, so it only ever ADDS one row to the front
 * desk's visitor list (Walk-ins & trials), reads nothing back, and is limited per visitor and for the whole site.
 */
export async function sendEnquiry(_prev: EnquiryState, formData: FormData): Promise<EnquiryState> {
  if (text(formData, "website")) return { ok: true }; // hidden field: only robots fill it in

  const parsed = schema.safeParse({
    fullName: text(formData, "fullName"),
    phone: text(formData, "phone"),
    email: text(formData, "email").toLowerCase(),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue?.message ?? t.failed, field: issue?.path[0] as EnquiryState["field"] };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (!allowAttempt(`enquiry|${ip}`, 4) || !allowAttempt("enquiry|all", 60)) return { error: t.tooMany };

  const train = formData.getAll("train").filter((v): v is string => typeof v === "string").slice(0, 8);
  const goals = [
    train.length && `Train: ${train.map((v) => v.slice(0, 40)).join(", ")}`,
    text(formData, "membership") && `Membership: ${text(formData, "membership").slice(0, 80)}`,
    text(formData, "coach") && `Coach: ${text(formData, "coach").slice(0, 60)}`,
    text(formData, "message").slice(0, 400),
  ]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 1000);

  try {
    const { error } = await createAdminClient()
      .from("visitors")
      .insert({ full_name: parsed.data.fullName, phone: parsed.data.phone, email: parsed.data.email || null, kind: "tour", source: "Website", goals: goals || null });
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("enquiry could not be saved:", e instanceof Error ? e.message : "unknown error");
    return { error: t.failed };
  }
  revalidatePath("/reception/visitors");
  revalidatePath("/owner/visitors");
  return { ok: true };
}
