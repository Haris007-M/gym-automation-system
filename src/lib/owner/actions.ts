"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth/operator";
import { createClient } from "@/lib/supabase/server";
import { dbMessage, number, text } from "@/lib/actions-util";
import type { FormState } from "@/lib/desk/types";
import { ownerText, usersText } from "@/config/site-data";

const uuid = z.string().uuid();

const packageSchema = z.object({
  id: z.union([z.literal(""), uuid]),
  name: z.string().min(2, ownerText.packages.nameRequired).max(80),
  description: z.string().max(500),
  durationDays: z.number().int(ownerText.packages.durationInvalid).min(1, ownerText.packages.durationInvalid).max(1830, ownerText.packages.durationInvalid),
  price: z.number().min(0, ownerText.packages.priceInvalid).max(100_000_000, ownerText.packages.priceInvalid),
  sortOrder: z.number().int().min(0).max(1000),
  isActive: z.boolean(),
});

/** Create or edit a package. Existing memberships keep the price they were sold at (invoices copy the amount). */
export async function savePackage(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireManager("packages");
  if (!session) return { error: usersText.notAllowed };
  const parsed = packageSchema.safeParse({
    id: text(formData, "id"),
    name: text(formData, "name"),
    description: text(formData, "description"),
    durationDays: number(formData, "durationDays"),
    price: number(formData, "price"),
    sortOrder: number(formData, "sortOrder"),
    isActive: text(formData, "isActive") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? usersText.generic };
  const d = parsed.data;
  const row = {
    name: d.name,
    description: d.description || null,
    duration_days: d.durationDays,
    price: d.price,
    sort_order: d.sortOrder,
    is_active: d.isActive,
  };
  const supabase = await createClient();
  const { error } = d.id ? await supabase.from("packages").update(row).eq("id", d.id) : await supabase.from("packages").insert(row);
  if (error) return { error: error.code === "23505" ? ownerText.packages.nameTaken : dbMessage(error, usersText.generic) };
  updateTag("public-packages"); // the website shows the new price right away
  for (const p of ["/owner/packages", "/owner", "/owner/admission", "/reception/packages", "/reception/admission"]) revalidatePath(p);
  return { ok: d.id ? ownerText.packages.updated : ownerText.packages.created, at: Date.now() };
}

/** Approve or reject a renewal / cancellation request. (Approving a cancellation cancels the membership in the database.) */
export async function reviewRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireManager("requests");
  const id = uuid.safeParse(text(formData, "requestId"));
  const decision = z.enum(["approved", "rejected"]).safeParse(text(formData, "decision"));
  const note = text(formData, "note").slice(0, 1000);
  if (!session || !id.success || !decision.success) return { error: usersText.notAllowed };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("membership_requests")
    .update({ status: decision.data, review_note: note || null })
    .eq("id", id.data)
    .eq("status", "pending")
    .select("id");
  if (error) return { error: dbMessage(error, usersText.generic) };
  if (!data?.length) return { error: ownerText.requests.alreadyDecided };
  for (const p of ["/owner/requests", "/reception/requests", "/owner", "/member/membership"]) revalidatePath(p);
  return { ok: decision.data === "approved" ? ownerText.requests.approved : ownerText.requests.rejected, at: Date.now() };
}
