import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { brand, contact } from "@/config/site-data";

export type Gym = { name: string; phone: string; email: string; address: string };

/**
 * The gym's public profile (name, phone, e-mail, address) as edited under Super admin → Gym settings.
 * It is shown to visitors who are not logged in (website, login page), so it is read on the server with the
 * service key and ONLY these four public fields are selected. Cached for 5 minutes and refreshed at once
 * when settings are saved (tag "gym-profile"). If the database cannot be reached, the defaults in site-data.ts are used.
 */
const load = unstable_cache(
  async () => {
    const { data } = await createAdminClient().from("gym_settings").select("name, phone, email, address").maybeSingle();
    return data;
  },
  ["gym-profile"],
  { tags: ["gym-profile"], revalidate: 300 },
);

export const getGym = cache(async (): Promise<Gym> => {
  let row: { name: string | null; phone: string | null; email: string | null; address: string | null } | null = null;
  try {
    row = await load();
  } catch {
    /* fall back to the defaults below */
  }
  return {
    name: row?.name?.trim() || brand.name,
    phone: row?.phone?.trim() || contact.phone,
    email: row?.email?.trim() || contact.email,
    address: row?.address?.trim() || contact.address,
  };
});
