import { NextRequest, NextResponse } from "next/server";
import { createR2PresignedUploadUrl, isR2Configured } from "@/lib/r2";
import { getActiveTenantContext } from "@/lib/tenant-context";
import {
  DOCUMENT_FOLDERS,
  MAX_DIRECT_UPLOAD_BYTES,
  formatBytes,
  resolveDocumentContentType,
  type DocumentFolder,
} from "@/lib/document-upload";

/**
 * Issues a short-lived presigned URL so the browser can upload a document straight
 * to R2. Only a small JSON payload touches this server; the file bytes never do.
 */
export async function POST(req: NextRequest) {
  try {
    const { farm } = await getActiveTenantContext();
    const body = await req.json();

    const filename = String(body.filename || "").trim().slice(0, 200);
    const folder = String(body.folder || "receipts") as DocumentFolder;
    const sizeBytes = Number(body.sizeBytes) || 0;

    if (!filename) {
      return NextResponse.json({ error: "A file name is required." }, { status: 400 });
    }

    if (!DOCUMENT_FOLDERS.includes(folder)) {
      return NextResponse.json({ error: "Unknown upload folder." }, { status: 400 });
    }

    const contentType = resolveDocumentContentType(filename, body.contentType);
    if (!contentType) {
      return NextResponse.json(
        { error: "Only PDF, JPG, PNG, WEBP, HEIC or HEIF documents can be uploaded." },
        { status: 400 }
      );
    }

    if (sizeBytes > MAX_DIRECT_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: `That file is larger than the ${formatBytes(MAX_DIRECT_UPLOAD_BYTES)} limit.` },
        { status: 413 }
      );
    }

    if (!isR2Configured) {
      return NextResponse.json({
        configured: false,
        mode: "local-fallback",
        message:
          "Cloudflare R2 credentials not set in .env; using local /public/uploads fallback.",
      });
    }

    const presigned = await createR2PresignedUploadUrl({
      farmId: farm.id,
      folder,
      filename,
      contentType,
    });

    if (!presigned) {
      return NextResponse.json({
        configured: false,
        mode: "local-fallback",
        message:
          "Cloudflare R2 is missing R2_PUBLIC_URL, so direct uploads are disabled; using the server upload path.",
      });
    }

    return NextResponse.json(
      {
        configured: true,
        mode: "cloudflare-r2",
        ...presigned,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Presign failed" },
      { status: 500 }
    );
  }
}
