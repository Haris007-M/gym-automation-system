/**
 * One clean format for phone numbers: digits only with the country code, e.g. 923001234567 (what WhatsApp links use).
 * Same rules as private.normalize_phone() in migration 0009; `npm run db:test` checks that both agree.
 * Numbers typed without a country code are taken as Pakistani (+92).
 */
export function normalizePhone(input: string): string {
  const typed = input.trim();
  let d = typed.replace(/[^0-9]/g, "");
  const plus = typed.startsWith("+");
  const withoutTrunkZero = (v: string) => (/^920\d{9,10}$/.test(v) ? `92${v.slice(3)}` : v); // +92 (0)300 ...
  if (plus || d.startsWith("00")) {
    if (!plus) d = d.slice(2);
    return withoutTrunkZero(d);
  }
  if (/^920\d{9,10}$/.test(d)) return withoutTrunkZero(d);
  if (/^0[1-9]\d{8,9}$/.test(d)) return `92${d.slice(1)}`;
  if (/^3\d{9}$/.test(d)) return `92${d}`;
  return d;
}

/**
 * Database filter that finds a member by name, member ID or phone. A phone (also a part of one) matches however it was
 * typed or saved. `search` must already be cleaned (no commas or brackets), because it goes into the filter text.
 */
export function memberSearchFilter(search: string): string {
  const parts = [`full_name.ilike.%${search}%`, `phone.ilike.%${search}%`, `member_code.ilike.%${search}%`];
  if (/^\+?[\d -]+$/.test(search)) {
    const digits = normalizePhone(search).replace(/^0+/, "");
    if (digits.length >= 3) parts.push(`phone_key.ilike.%${digits}%`);
  }
  return parts.join(",");
}
