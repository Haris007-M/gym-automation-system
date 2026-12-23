import "server-only";

/**
 * Small in-memory throttle for login-type forms (best effort: it resets on restart and is per
 * server instance). Supabase Auth applies its own rate limits as the real backstop.
 */
const hits = new Map<string, number[]>();

export function allowAttempt(key: string, max = 6, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
  }
  return true;
}

export function resetAttempts(key: string) {
  hits.delete(key);
}
