import {
  resolveDocumentContentType,
  type DocumentFolder,
} from "./document-upload";

export type DirectUploadResult =
  | { status: "uploaded"; key: string; url: string }
  | { status: "unavailable"; reason: string };

/**
 * Uploads a document straight from the browser to R2 using a presigned URL.
 * Throws on network/signature failures so the caller can fall back to the server
 * upload path (e.g. when the bucket has no CORS rule yet).
 */
export async function uploadDocumentDirect(params: {
  file: File;
  folder: DocumentFolder;
  farmId?: string;
}): Promise<DirectUploadResult> {
  const contentType = resolveDocumentContentType(params.file.name, params.file.type);
  if (!contentType) {
    throw new Error(
      "Only PDF, JPG, PNG, WEBP, HEIC or HEIF documents can be uploaded."
    );
  }

  const presignRes = await fetch("/api/r2/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      farmId: params.farmId,
      filename: params.file.name,
      contentType,
      folder: params.folder,
      sizeBytes: params.file.size,
    }),
  });

  const presign = await presignRes.json().catch(() => null);

  if (!presignRes.ok) {
    throw new Error(
      (presign && presign.error) || `Could not prepare the upload (HTTP ${presignRes.status}).`
    );
  }

  if (!presign?.configured) {
    return {
      status: "unavailable",
      reason: presign?.message || "Cloud storage is not configured.",
    };
  }

  const put = await fetch(presign.uploadUrl as string, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: params.file,
  });

  if (!put.ok) {
    throw new Error(`Upload to storage failed (HTTP ${put.status}).`);
  }

  return {
    status: "uploaded",
    key: presign.key as string,
    url: presign.publicUrl as string,
  };
}
