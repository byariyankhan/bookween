import { NextResponse } from "next/server";
import sharp from "sharp";
import { uuidv7 } from "uuidv7";
import { auth } from "@/server/auth";
import { isObjectStorageConfigured, uploadPublicObject } from "@/server/storage";

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_WIDTH = 1600;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

// Cover images / inline article images — unlike the avatar route, this
// preserves aspect ratio (no crop) and only caps the width, since these
// aren't meant to render inside a fixed circular frame.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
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
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json({ error: "Unsupported image type" }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Image is too large (max 8MB)" }, { status: 400 });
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
