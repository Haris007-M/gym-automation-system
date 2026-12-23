import "server-only";
import { randomInt } from "node:crypto";

// no look-alike characters (0/O, 1/l/I) so a password read aloud or copied by hand stays correct
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";

const pick = (set: string) => set[randomInt(set.length)];

/** Cryptographically random temporary password, e.g. "Kp7m-Xr4t-Qn9w" (12 characters + 2 dashes). */
export function generateTempPassword() {
  for (;;) {
    const chars = Array.from({ length: 12 }, () => pick(LETTERS + DIGITS));
    const pw = chars.join("");
    if (/[A-Za-z]/.test(pw) && /[0-9]/.test(pw)) return `${pw.slice(0, 4)}-${pw.slice(4, 8)}-${pw.slice(8)}`;
  }
}
