import { NextResponse } from "next/server";
import sharp from "sharp";
import { mediaStorageKey, shortMediaSuffix } from "@/lib/media-keys";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";
import { auth } from "@/server/auth";
import { isObjectStorageConfigured, uploadPublicObject } from "@/server/storage";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// Storage only — does not touch `user.image` itself. The client persists the
// returned URL via authClient.updateUser({ image }), the same primitive the
// Settings name field already uses, instead of this route reimplementing it.
//
// Deliberately doesn't gate on `file.type` — see the matching note in
// api/upload/image/route.ts. Whether sharp can decode the bytes is the only
// check that means anything; the browser's reported MIME type isn't
// reliable enough to reject on.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.upload, session.user.id);
  if (limited) return limited;

  if (!isObjectStorageConfigured()) {
    return NextResponse.json(
      { error: "Image uploads aren't configured yet" },
      { status: 503 },
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: `Image is too large (max ${MAX_IMAGE_UPLOAD_LABEL})` },
      { status: 400 },
    );
  }

  const inputBuffer = Buffer.from(await file.arrayBuffer());

  let outputBuffer: Buffer;
  try {
    outputBuffer = await sharp(inputBuffer)
      .resize(256, 256, { fit: "cover" })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "Couldn't process that image" }, { status: 400 });
  }

  // Named from the account's own name, under the account's own folder. The
  // uploader's filename is ignored entirely — it is attacker-controlled and
  // usually meaningless.
  const key = mediaStorageKey({
    folder: "profiles",
    entityId: session.user.id,
    title: session.user.name,
    role: "profile",
    suffix: shortMediaSuffix(),
  });
  const url = await uploadPublicObject(key, outputBuffer, "image/webp");

  return NextResponse.json({ url });
}
