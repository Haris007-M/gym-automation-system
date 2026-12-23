/** Small helpers shared by server actions (plain functions: no "use server" here). */

export const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
};

export const number = (fd: FormData, key: string) => {
  const v = text(fd, key);
  return v === "" ? 0 : Number(v);
};

/**
 * Database errors that are written for people (the gym's rules: "payment exceeds the amount due", …) are safe to
 * show as they are. Anything else becomes a generic message, so internal details never reach the browser.
 */
const showable = new Set(["23505", "23514", "42501", "23503"]);
export const dbMessage = (error: { code?: string; message: string }, generic: string) =>
  error.code && showable.has(error.code) ? error.message : generic;
