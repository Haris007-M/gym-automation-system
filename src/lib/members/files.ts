/** Member photo and ID document: shared rules for the upload form (browser), the server action and the download route. */
export const FILE_KINDS = ["photo", "id"] as const;
export type FileKind = (typeof FILE_KINDS)[number];
export const isFileKind = (v: unknown): v is FileKind => typeof v === "string" && (FILE_KINDS as readonly string[]).includes(v);

export const FILES_BUCKET = "member-files";
export const MAX_FILE_BYTES = 3 * 1024 * 1024; // same limit as the storage bucket (migration 0002)
export const FILE_COLUMN = { photo: "photo_path", id: "id_document_path" } as const;

/** One fixed place per member and kind, so a new upload always replaces the old file and leaves no copy behind. */
export const filePath = (memberId: string, kind: FileKind) => `${memberId}/${kind === "photo" ? "photo" : "id-document"}`;
export const fileUrl = (memberId: string, kind: FileKind, version = "") => `/member-files/${memberId}/${kind}${version ? `?v=${encodeURIComponent(version)}` : ""}`;

/** What a file really is, read from its first bytes. The name and the type sent by the browser are not trusted. */
export function sniffType(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | "application/pdf" | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(0, 5) === "%PDF-") return "application/pdf";
  return null;
}
