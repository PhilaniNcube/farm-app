// Shared between server and client code — keep this module free of Node-only imports.

export type DocumentFolder =
  | "receipts"
  | "parcels"
  | "livestock"
  | "logos";

export const DOCUMENT_FOLDERS: DocumentFolder[] = [
  "receipts",
  "parcels",
  "livestock",
  "logos",
];

/** Largest file the browser uploads straight to R2. */
export const MAX_DIRECT_UPLOAD_BYTES = 25 * 1024 * 1024;

/**
 * Largest file we fall back to sending through the server action.
 * Must stay below `experimental.serverActions.bodySizeLimit` in next.config.ts, which
 * counts multipart boundaries and field metadata as well as the file bytes.
 */
export const MAX_SERVER_UPLOAD_BYTES = 9 * 1024 * 1024;

const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

const ALLOWED_CONTENT_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

export function isAllowedDocumentType(contentType: string): boolean {
  return ALLOWED_CONTENT_TYPES.has(contentType.toLowerCase().split(";")[0].trim());
}

/**
 * Resolves a trustworthy content type from the file name/declared MIME type.
 * Returns null when the document is not one we accept.
 */
export function resolveDocumentContentType(
  fileName: string,
  declaredType?: string | null
): string | null {
  const declared = (declaredType || "").toLowerCase().split(";")[0].trim();
  const normalized = declared === "image/jpg" ? "image/jpeg" : declared;
  if (isAllowedDocumentType(normalized)) return normalized;

  const extension = fileName.split(".").pop()?.toLowerCase() || "";
  return EXTENSION_CONTENT_TYPES[extension] ?? null;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} bytes`;
}
