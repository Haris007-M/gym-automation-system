"use server";

import { revalidatePath, updateTag } from "next/cache";
import { settingsText, websiteText as t } from "@/config/site-data";
import { cleanContent, uploadedPhotos } from "@/config/website";
import { getVerifiedSession } from "@/lib/auth/session";
import type { FormState } from "@/lib/desk/types";
import { MAX_FILE_BYTES, sniffType } from "@/lib/members/files";
import { createClient } from "@/lib/supabase/server";
import { WEBSITE_TAG } from "@/lib/website/load";
import { PHOTO_BUCKET, PHOTO_TYPES, PHOTO_URL } from "@/lib/website/photos";

/** Checked here on every call, and again by Row Level Security in the database. */
async function isSuperAdmin() {
  const s = await getVerifiedSession();
  return !!s && s.profile.status === "active" && !s.profile.must_change_password && s.profile.role === "super_admin";
}

/** Publishes the website: its name (shared with Gym settings) and its texts, photos and colours. */
export async function saveWebsite(input: { name: string; content: unknown }): Promise<FormState> {
  if (!(await isSuperAdmin())) return { error: t.notAllowed };
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 120) return { error: settingsText.nameRequired };
  const { content, errors } = cleanContent(input.content);
  if (errors.length) return { error: errors[0] };

  const supabase = await createClient();
  const before = await supabase.from("website_settings").select("content").maybeSingle();
  if (before.error || !before.data) return { error: t.needsMigration };
  const { data, error } = await supabase.from("website_settings").update({ content }).eq("id", true).select("id");
  if (error || !data?.length) return { error: t.failed };
  updateTag(WEBSITE_TAG);

  const gym = await supabase.from("gym_settings").select("name").maybeSingle();
  if (gym.data?.name !== name) {
    const renamed = await supabase.from("gym_settings").update({ name }).eq("id", true).select("id");
    if (renamed.error || !renamed.data?.length) return { error: `${t.saved} But the gym name could not be changed.` };
    updateTag("gym-profile");
  }

  // Photos that were on the website until now and are not used any more.
  const inUse = uploadedPhotos(content);
  const unused = [...uploadedPhotos(cleanContent(before.data.content).content)].filter((p) => !inUse.has(p)).map((p) => p.slice(PHOTO_URL.length));
  if (unused.length) await supabase.storage.from(PHOTO_BUCKET).remove(unused);

  revalidatePath("/", "layout");
  return { ok: t.saved, at: Date.now() };
}

/** Stores one photo and returns its address. It appears on the website only after "Save and publish". */
export async function uploadWebsitePhoto(formData: FormData): Promise<{ url?: string; error?: string }> {
  if (!(await isSuperAdmin())) return { error: t.notAllowed };
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size || file.size > MAX_FILE_BYTES) return { error: t.photoBad };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffType(bytes);
  if (!type || type === "application/pdf") return { error: t.photoBad };

  const name = `${crypto.randomUUID()}.${PHOTO_TYPES[type]}`;
  const { error } = await (await createClient()).storage.from(PHOTO_BUCKET).upload(name, bytes, { contentType: type, cacheControl: "31536000" });
  if (error) {
    console.error("website photo could not be stored:", error.message);
    return { error: /bucket not found/i.test(error.message) ? t.needsMigration : t.photoFailed };
  }
  return { url: `${PHOTO_URL}${name}` };
}
