import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

// A second, separate R2 bucket for verification documents (ID/credentials/
// portfolio material) — deliberately *not* the same bucket as storage.ts's
// `uploadPublicObject`. That bucket has R2's "Public Development URL"
// turned on, so anything written there is reachable by anyone who has or
// guesses the key, regardless of what prefix it's under — a "private-
// looking" key path in a public bucket is not actually private. This
// bucket is never given public access at all; the only way to read an
// object back is the authenticated S3 API call this module makes, gated by
// the staff-only streaming route (see /api/admin/verification/.../documents/[documentId]).
const accountId = process.env.R2_ACCOUNT_ID;
const bucket = process.env.R2_VERIFICATION_BUCKET;
const accessKeyId = process.env.R2_VERIFICATION_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_VERIFICATION_SECRET_ACCESS_KEY;

const s3 =
  accountId && accessKeyId && secretAccessKey
    ? new S3Client({
        region: "auto",
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId, secretAccessKey },
      })
    : null;

export function isVerificationStorageConfigured() {
  return Boolean(s3 && bucket);
}

export async function uploadVerificationDocument(
  key: string,
  body: Buffer,
  contentType: string,
): Promise<void> {
  if (!s3 || !bucket) {
    throw new Error(
      "Verification document storage is not configured (R2_ACCOUNT_ID / R2_VERIFICATION_BUCKET / R2_VERIFICATION_ACCESS_KEY_ID / R2_VERIFICATION_SECRET_ACCESS_KEY)",
    );
  }

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      // No `CacheControl: public` — these are never served through a CDN
      // or a public URL, only re-fetched one at a time by the staff proxy.
    }),
  );
}

// Account-deletion cleanup — removes a user's verification documents from
// the private bucket. Best-effort by design: a storage hiccup must not
// block the deletion of the user's data rows (same "app-first, storage
// after" reasoning as the post-delete flow in /api/articles/[id]).
export async function deleteVerificationObjects(keys: string[]): Promise<void> {
  if (!s3 || !bucket || keys.length === 0) return;
  const { DeleteObjectsCommand } = await import("@aws-sdk/client-s3");
  await s3.send(
    new DeleteObjectsCommand({
      Bucket: bucket,
      Delete: { Objects: keys.map((key) => ({ Key: key })) },
    }),
  );
}

// Documents are capped at MAX_VERIFICATION_DOCUMENT_BYTES (4MB), so
// buffering the whole object in memory for the staff download route is
// simpler than a true stream-through and not a real resource concern at
// this size.
export async function downloadVerificationDocument(
  key: string,
): Promise<{ body: Uint8Array; contentType: string } | null> {
  if (!s3 || !bucket) return null;

  const response = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!response.Body) return null;

  const body = await response.Body.transformToByteArray();
  return { body, contentType: response.ContentType ?? "application/octet-stream" };
}
