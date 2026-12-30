import "server-only";

/** Public bucket (migration 0010). The website shows its photos through /site-photos/<file>. */
export const PHOTO_BUCKET = "website";
export const PHOTO_URL = "/site-photos/";
export const PHOTO_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export const PHOTO_FILE = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;
