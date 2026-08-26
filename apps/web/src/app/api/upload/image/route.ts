import { NextResponse } from "next/server";
import sharp from "sharp";
import { mediaStorageKey, shortMediaSuffix, type MediaRole } from "@/lib/media-keys";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { isObjectStorageConfigured, uploadPublicObject } from "@/server/storage";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

const MAX_WIDTH = 1600;

// Ids arrive from the client, so they are checked for shape before being
// used as a path segment — a key is a filesystem-ish path and has no
// business containing whatever a caller feels like sending.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  // Where this image belongs, so the key can say what it is. The client
  // sends it; the ownership checks below are what make that safe.
  const kind = String(formData.get("kind") ?? "");
  const articleId = String(formData.get("articleId") ?? "");
  const serviceId = String(formData.get("serviceId") ?? "");
  const title = String(formData.get("title") ?? "");
  const suffix = shortMediaSuffix();

  let key: string;
  if (kind === "service" && UUID.test(serviceId)) {
    // A service row is created after its image, so the id is minted by the
    // client and passed to both calls. Nothing exists to own yet — but if a
    // row DOES exist under that id it must be the caller's, or one writer
    // could file uploads under another writer's item.
    const existing = await db
      .selectFrom("writerService")
      .select("userId")
      .where("id", "=", serviceId)
      .executeTakeFirst();
    if (existing && existing.userId !== session.user.id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    key = mediaStorageKey({ folder: "services", entityId: serviceId, title, role: "service", suffix });
  } else if (UUID.test(articleId)) {
    const existing = await db
      .selectFrom("post")
      .select("authorId")
      .where("id", "=", articleId)
      .executeTakeFirst();
    // Same rule, same reason. A brand-new draft has no row yet — the editor
    // mints its id before the first autosave — so "no row" is allowed and
    // only a row belonging to someone else is refused.
    if (existing && existing.authorId !== session.user.id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const role: MediaRole = kind === "cover" ? "cover" : "image";
    key = mediaStorageKey({ folder: "articles", entityId: articleId, title, role, suffix });
  } else {
    // No usable context — still better than the uploader's filename, and
    // still collision-free, just less descriptive.
    key = mediaStorageKey({
      folder: "articles",
      entityId: session.user.id,
      title,
      role: "image",
      suffix,
    });
  }

  const url = await uploadPublicObject(key, outputBuffer, "image/webp");

  return NextResponse.json({ url });
}
