import { NextResponse } from "next/server";
import sharp from "sharp";
import { uuidv7 } from "uuidv7";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { isObjectStorageConfigured, uploadPublicObject } from "@/server/storage";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

const MAX_WIDTH = 1600;

// Cover images / inline article images — unlike the avatar route, this
// preserves aspect ratio (no crop) and only caps the width, since these
// aren't meant to render inside a fixed circular frame.
//
// Deliberately doesn't gate on `file.type` — a browser derives that from
// the OS's MIME registry, and a real webp upload was being rejected
// outright because Windows had no association for the extension, so the
// browser reported an empty string instead of "image/webp". Whether sharp
// can actually decode the bytes is the only check that means anything.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.upload, session.user.id);
  if (limited) return limited;

  // Article images are a writer-only surface (editor cover/body images,
  // change-cover on own posts) — same verified-writer rule as the draft
  // and publish APIs, so an unverified account can't push objects into
  // the media bucket through this route. Avatars have their own route.
  const callerProfile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (!callerProfile?.verifiedCategory) {
    return NextResponse.json(
      { error: "Only verified writers can upload article images." },
      { status: 403 },
    );
  }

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
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "Couldn't process that image" }, { status: 400 });
  }

  const key = `articles/${session.user.id}/${uuidv7()}.webp`;
  const url = await uploadPublicObject(key, outputBuffer, "image/webp");

  return NextResponse.json({ url });
}
