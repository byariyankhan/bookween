import { DeleteObjectsCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { keyForPublicUrl, publicUrlForKey } from "@/lib/media-keys";

const accountId = process.env.R2_ACCOUNT_ID;
const bucket = process.env.R2_BUCKET;
const publicBaseUrl = process.env.R2_PUBLIC_URL;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

const s3 =
  accountId && accessKeyId && secretAccessKey
    ? new S3Client({
        region: "auto",
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId, secretAccessKey },
      })
    : null;

export function isObjectStorageConfigured() {
  return Boolean(s3 && bucket && publicBaseUrl);
}

// Uploads a file and returns its public (CDN-served) URL. Keys are built by
// src/lib/media-keys.ts and always end in a random suffix, so a re-upload
// never collides with — or needs to invalidate — a previously cached URL.
export async function uploadPublicObject(
  key: string,
  body: Buffer,
  contentType: string,
): Promise<string> {
  if (!s3 || !bucket || !publicBaseUrl) {
    throw new Error(
      "Object storage is not configured (R2_ACCOUNT_ID / R2_BUCKET / R2_PUBLIC_URL / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY)",
    );
  }

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return publicUrlForKey(publicBaseUrl, key);
}


// Every uploaded image gets its own key ending in a random suffix (see
// uploadPublicObject) and is only ever referenced from the one place it was
// inserted — there's
// no shared media library/picker that could reuse a URL across posts — so
// deleting whichever post/profile stopped referencing a URL is always safe.
// Takes full public URLs (what's actually stored in `post.coverImageUrl` /
// embedded in the Tiptap content) and strips the public base URL back down
// to the raw R2 key `uploadPublicObject` originally wrote.
export async function deletePublicObjects(urls: string[]): Promise<void> {
  if (!s3 || !bucket || !publicBaseUrl || urls.length === 0) return;

  const keys = urls
    .map((url) => keyForPublicUrl(publicBaseUrl, url))
    .filter((key): key is string => key !== null);
  if (keys.length === 0) return;

  await s3.send(
    new DeleteObjectsCommand({
      Bucket: bucket,
      Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
    }),
  );
}
