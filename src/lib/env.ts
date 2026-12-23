/** Reads the public Supabase settings. Returns null when .env.local is not filled in yet. */
export function getSupabaseEnv() {
  // Literal property access is required so Next.js can inline NEXT_PUBLIC_* values.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

/** Public address of the site. Used for e-mail links — never taken from request headers. */
export function getSiteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}
