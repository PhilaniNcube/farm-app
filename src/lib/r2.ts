import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "node:fs/promises";
import path from "node:path";
import {
  MAX_DIRECT_UPLOAD_BYTES,
  isAllowedDocumentType,
  resolveDocumentContentType,
  type DocumentFolder,
} from "./document-upload";

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || "farm-os-assets";
const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL;

export const isR2Configured = Boolean(
  R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY
);

export const r2Client = isR2Configured
  ? new S3Client({
      region: "auto",
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID!,
        secretAccessKey: R2_SECRET_ACCESS_KEY!,
      },
    })
  : null;

export interface UploadResult {
  key: string;
  url: string;
  storageProvider: "cloudflare-r2" | "local-fallback";
  sizeBytes: number;
  contentType: string;
}

export interface PresignedUpload {
  uploadUrl: string;
  publicUrl: string;
  key: string;
  contentType: string;
  maxBytes: number;
  expiresIn: number;
}

/**
 * Public URL for a stored object. Requires R2_PUBLIC_URL (r2.dev domain or custom
 * domain); the S3 endpoint itself is never publicly readable.
 */
export function getR2PublicUrl(key: string): string | null {
  if (!R2_PUBLIC_URL) return null;
  return `${R2_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
}

/**
 * Generates a presigned upload URL for direct browser-to-R2 uploads when R2 is configured.
 */
export async function createR2PresignedUploadUrl(params: {
  farmId: string;
  folder: DocumentFolder;
  filename: string;
  contentType: string;
}): Promise<PresignedUpload | null> {
  if (!r2Client) return null;

  const safeName = params.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `farms/${params.farmId}/${params.folder}/${Date.now()}-${safeName}`;

  const command = new PutObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: key,
    ContentType: params.contentType,
  });

  // ContentType is part of the signature, so the browser must send exactly this header.
  const uploadUrl = await getSignedUrl(r2Client, command, { expiresIn: 3600 });
  const publicUrl = getR2PublicUrl(key);
  if (!publicUrl) return null;

  return {
    uploadUrl,
    publicUrl,
    key,
    contentType: params.contentType,
    maxBytes: MAX_DIRECT_UPLOAD_BYTES,
    expiresIn: 3600,
  };
}

/**
 * Confirms an object the browser uploaded straight to R2 before it is attached to a
 * record. Verifies the key belongs to this farm, the object exists, and its size and
 * content type are acceptable. Rejects and deletes anything that fails.
 */
export async function confirmR2Upload(params: {
  farmId: string;
  key: string;
}): Promise<string | null> {
  if (!r2Client) return null;

  const prefix = `farms/${params.farmId}/`;
  if (!params.key.startsWith(prefix) || params.key.includes("..")) return null;

  const publicUrl = getR2PublicUrl(params.key);
  if (!publicUrl) return null;

  try {
    const head = await r2Client.send(
      new HeadObjectCommand({ Bucket: R2_BUCKET_NAME, Key: params.key })
    );

    const size = head.ContentLength ?? 0;
    const contentType = (head.ContentType || "").toLowerCase().split(";")[0].trim();
    const valid =
      size > 0 &&
      size <= MAX_DIRECT_UPLOAD_BYTES &&
      isAllowedDocumentType(contentType);

    if (!valid) {
      await r2Client.send(
        new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: params.key })
      );
      return null;
    }

    return publicUrl;
  } catch {
    return null;
  }
}

/**
 * Generates a presigned download URL for private R2 objects.
 */
export async function getR2SignedDownloadUrl(key: string): Promise<string | null> {
  if (!r2Client) return null;
  const command = new GetObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: key,
  });
  return getSignedUrl(r2Client, command, { expiresIn: 3600 });
}

/**
 * Uploads a File/Buffer to Cloudflare R2 if configured, or falls back cleanly to /public/uploads
 * in local development so receipts, farm logos, and field photos work out of the box.
 */
export async function uploadFarmObject(params: {
  farmId: string;
  folder: DocumentFolder;
  file: File;
}): Promise<UploadResult> {
  const bytes = Buffer.from(await params.file.arrayBuffer());
  const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `farms/${params.farmId}/${params.folder}/${Date.now()}-${safeName}`;
  const contentType =
    params.file.type || resolveDocumentContentType(params.file.name) || "application/octet-stream";

  if (r2Client) {
    await r2Client.send(
      new PutObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: key,
        Body: bytes,
        ContentType: contentType,
      })
    );

    const url =
      getR2PublicUrl(key) ??
      `https://${R2_BUCKET_NAME}.${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${key}`;

    return {
      key,
      url,
      storageProvider: "cloudflare-r2",
      sizeBytes: bytes.byteLength,
      contentType,
    };
  }

  // Local fallback storage in /public/uploads
  const relativeDir = path.join("uploads", params.farmId, params.folder);
  const fullDir = path.join(process.cwd(), "public", relativeDir);
  await fs.mkdir(fullDir, { recursive: true });

  const fileName = `${Date.now()}-${safeName}`;
  const fullPath = path.join(fullDir, fileName);
  await fs.writeFile(fullPath, bytes);

  const url = `/uploads/${params.farmId}/${params.folder}/${fileName}`;
  return {
    key,
    url,
    storageProvider: "local-fallback",
    sizeBytes: bytes.byteLength,
    contentType,
  };
}

export async function deleteFarmObjectByUrl(params: {
  farmId: string;
  url: string | null | undefined;
}): Promise<void> {
  const { farmId, url } = params;
  if (!url) return;

  const localPrefix = `/uploads/${farmId}/`;
  if (url.startsWith(localPrefix) && !url.includes("..")) {
    const relativePath = url.replace(/^\//, "");
    const publicDir = path.resolve(process.cwd(), "public");
    const fullPath = path.resolve(publicDir, relativePath);
    if (fullPath.startsWith(publicDir + path.sep)) {
      try {
        await fs.unlink(fullPath);
      } catch {
        // Ignore missing files or cleanup failures so deletion succeeds.
      }
    }
    return;
  }

  if (!r2Client) return;

  const r2Prefix = `farms/${farmId}/`;
  const keyIndex = url.indexOf(r2Prefix);
  if (keyIndex === -1) return;

  const key = url.slice(keyIndex).split("?")[0];
  if (!key.startsWith(r2Prefix) || key.includes("..")) return;

  try {
    await r2Client.send(
      new DeleteObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: key,
      })
    );
  } catch {
    // Ignore storage cleanup failures so DB deletion stays consistent.
  }
}

