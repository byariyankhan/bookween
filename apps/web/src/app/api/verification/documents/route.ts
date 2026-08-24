import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { sniffDocumentType } from "@/lib/file-signatures";
import {
  MAX_VERIFICATION_DOCUMENT_BYTES,
  MAX_VERIFICATION_DOCUMENT_LABEL,
  MAX_VERIFICATION_UPLOADS_PER_HOUR,
} from "@/lib/uploads";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { logVerificationAudit } from "@/server/verification-audit";
import { isVerificationStorageConfigured, uploadVerificationDocument } from "@/server/verification-storage";

// Strips characters that would be unsafe to later reflect into a
// Content-Disposition response header (the staff download route does
// exactly that) — control characters and quotes, the classic header-
// injection vector for a user-supplied filename.
function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[\x00-\x1f\x7f"]/g, "").trim();
  return (cleaned || "document").slice(0, 200);
}

// A document is uploaded on its own, before the application it'll belong
// to exists (the form collects category/notes/document together, but the
// application row can't be created until we know what to attach) —
// POST /api/verification/applications verifies ownership and attaches it.
// Real server-side type detection (magic bytes, see sniffDocumentType) —
// never trusts the client-reported MIME type or the file extension.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  if (!isVerificationStorageConfigured()) {
    return NextResponse.json({ error: "Document uploads aren't configured yet" }, { status: 503 });
  }

  // Narrow, DB-based guard against a scripted upload flood — this app has
  // no general rate-limiting infrastructure (a known, project-wide,
  // explicitly-deferred gap; see uploads.ts), so this is local to this one
  // endpoint's abuse surface, not a general solution.
  const recentUploads = await db
    .selectFrom("verificationDocument")
    .select((eb) => eb.fn.countAll<string>().as("count"))
    .where("uploaderId", "=", session.user.id)
    .where("createdAt", ">", new Date(Date.now() - 60 * 60 * 1000))
    .executeTakeFirstOrThrow();
  if (Number(recentUploads.count) >= MAX_VERIFICATION_UPLOADS_PER_HOUR) {
    return NextResponse.json({ error: "Too many uploads — try again in a bit." }, { status: 429 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }
  if (file.size > MAX_VERIFICATION_DOCUMENT_BYTES) {
    return NextResponse.json(
      { error: `File is too large (max ${MAX_VERIFICATION_DOCUMENT_LABEL})` },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const contentType = sniffDocumentType(buffer);
  if (!contentType) {
    return NextResponse.json({ error: "Upload a PDF, JPG, or PNG file." }, { status: 400 });
  }

  const id = uuidv7();
  const key = `verification/${session.user.id}/${id}`;
  await uploadVerificationDocument(key, buffer, contentType);

  await db
    .insertInto("verificationDocument")
    .values({
      id,
      applicationId: null,
      uploaderId: session.user.id,
      storageKey: key,
      fileName: sanitizeFileName(file.name),
      contentType,
      byteSize: file.size,
    })
    .execute();

  await logVerificationAudit({ actorId: session.user.id, action: "document_uploaded", detail: id });

  return NextResponse.json({ documentId: id });
}
