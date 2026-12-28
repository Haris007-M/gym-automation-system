import "server-only";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";

export type PublicPackage = { name: string; description: string | null; duration_days: number; price: number };

/**
 * The packages on sale, for the public website. Visitors have no database access, so the server reads them with the service
 * key and only these public fields. Cached for 5 minutes and refreshed at once when a package is saved (tag "public-packages").
 */
const load = unstable_cache(
  async (): Promise<PublicPackage[]> => {
    const { data, error } = await createAdminClient()
      .from("packages")
      .select("name, description, duration_days, price")
      .eq("is_active", true)
      .order("sort_order")
      .order("price");
    if (error) throw new Error(error.message); // thrown, so a failure is never cached
    return (data ?? []).map((p) => ({ ...p, price: Number(p.price) }));
  },
  ["public-packages"],
  { tags: ["public-packages"], revalidate: 300 },
);

/** Empty when the database cannot be reached: the website then asks visitors to contact the gym instead of showing an old price. */
export async function getPublicPackages(): Promise<PublicPackage[]> {
  try {
    return await load();
  } catch {
    return [];
  }
}
