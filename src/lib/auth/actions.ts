"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteUrl, getSupabaseEnv } from "@/lib/env";
import { ROLE_HOME, isRole, safeNextPath } from "@/lib/auth/roles";
import { allowAttempt, resetAttempts } from "@/lib/security/rate-limit";
import { authText } from "@/config/site-data";

export type FormState = { error?: string; success?: string; email?: string };

const emailSchema = z.string().trim().toLowerCase().email().max(254);
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(200) });
const resetSchema = z.object({
  password: z
    .string()
    .min(10, authText.passwordRule)
    .max(200)
    .regex(/[A-Za-z]/, authText.passwordRule)
    .regex(/[0-9]/, authText.passwordRule),
  confirm: z.string(),
});

async function clientKey(extra: string) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return `${ip}|${extra}`;
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const typedEmail = String(formData.get("email") ?? "").slice(0, 254); // echoed back so the field is not wiped
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: authText.invalidCredentials, email: typedEmail };
  if (!getSupabaseEnv()) return { error: authText.notConfigured, email: typedEmail };

  const key = await clientKey(parsed.data.email);
  if (!allowAttempt(key)) return { error: authText.tooManyAttempts, email: typedEmail };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  // Same message for "no such user" and "wrong password" so accounts cannot be guessed.
  if (error || !data.user) return { error: authText.invalidCredentials, email: typedEmail };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status, must_change_password")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile || !isRole(profile.role)) {
    await supabase.auth.signOut();
    return { error: authText.noProfile, email: typedEmail };
  }
  if (profile.status !== "active") {
    await supabase.auth.signOut();
    return { error: authText.suspended, email: typedEmail };
  }

  resetAttempts(key);
  if (profile.must_change_password) redirect("/change-password");
  redirect(safeNextPath(formData.get("next"), profile.role) ?? ROLE_HOME[profile.role]);
}

export async function logout() {
  if (getSupabaseEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { error: authText.invalidEmail };
  if (!getSupabaseEnv()) return { error: authText.notConfigured };

  if (!allowAttempt(await clientKey(`reset|${parsed.data}`), 3)) return { error: authText.tooManyAttempts };

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${getSiteUrl()}/auth/callback?next=/reset-password`,
  });
  // Always the same answer, whether or not the e-mail has an account.
  return { success: authText.resetSent };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? authText.passwordRule };
  if (parsed.data.password !== parsed.data.confirm) return { error: authText.passwordMismatch };
  if (!getSupabaseEnv()) return { error: authText.notConfigured };

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: authText.linkExpired };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: authText.passwordUpdateFailed };
  // Only the server may clear the "temporary password" flag (the browser has no privilege for it).
  const { error: flagError } = await createAdminClient()
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", data.user.id);
  if (flagError) return { error: authText.passwordUpdateFailed };
  redirect("/dashboard");
}
