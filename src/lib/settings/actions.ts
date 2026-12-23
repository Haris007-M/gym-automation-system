"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getVerifiedSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { dbMessage, number, text } from "@/lib/actions-util";
import type { FormState } from "@/lib/desk/types";
import { receptionFeatures, settingsText, timeZones, usersText } from "@/config/site-data";

const schema = z.object({
  name: z.string().min(2, settingsText.nameRequired).max(120),
  phone: z.union([z.literal(""), z.string().regex(/^[0-9+\-\s()]{5,30}$/, usersText.phoneInvalid)]),
  email: z.union([z.literal(""), z.string().email(usersText.emailInvalid).max(254)]),
  address: z.string().max(300),
  timezone: z.string().refine((v) => (timeZones as readonly string[]).includes(v), settingsText.timezoneInvalid),
  reminderDays: z.number().int(settingsText.reminderInvalid).min(0, settingsText.reminderInvalid).max(60, settingsText.reminderInvalid),
});

/** Super admin (and the gym owner, by database rule) edit the gym profile. Re-checked here and again by Row Level Security. */
export async function saveGymSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const s = await getVerifiedSession();
  if (!s || s.profile.status !== "active" || s.profile.must_change_password) return { error: usersText.notAllowed };
  if (s.profile.role !== "super_admin" && s.profile.role !== "gym_owner") return { error: usersText.notAllowed };

  const parsed = schema.safeParse({
    name: text(formData, "name"),
    phone: text(formData, "phone"),
    email: text(formData, "email").toLowerCase(),
    address: text(formData, "address"),
    timezone: text(formData, "timezone"),
    reminderDays: number(formData, "reminderDays"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? usersText.generic };
  const d = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gym_settings")
    .update({
      name: d.name, phone: d.phone || null, email: d.email || null, address: d.address || null, timezone: d.timezone, renewal_reminder_days: d.reminderDays,
      // only when the form actually showed the switch (the column exists once migration 0008 has been run)
      ...(formData.get("hasSwitch") === "1" ? { receptionist_access: formData.getAll("access").filter((v): v is string => typeof v === "string" && receptionFeatures.some((f) => f.key === v)) } : {}),
    })
    .eq("id", true)
    .select("id");
  if (error) return { error: dbMessage(error, usersText.generic) };
  if (!data?.length) return { error: usersText.notAllowed };
  updateTag("gym-profile"); // the name / contact details change everywhere right away
  revalidatePath("/", "layout");
  return { ok: settingsText.saved, at: Date.now() };
}
