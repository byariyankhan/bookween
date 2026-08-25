import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";
import { logVerificationAudit } from "@/server/verification-audit";
import { downloadVerificationDocument } from "@/server/verification-storage";

// Escapes a filename for a `Content-Disposition` header value — quotes and
// backslashes are the two characters that matter inside a quoted-string
// per RFC 6266; `sanitizeFileName` at upload time already stripped control
// characters, this only needs to handle the two left.
function escapeForContentDisposition(name: string): string {
  return name.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

// Streams one verification document's bytes to a staff viewer — the only
// way any of these files is ever readable, since they live in a private R2
// bucket with no public URL (see verification-storage.ts). Re-checks staff
// role independently (never trusts the page/list view already ran), and
// re-checks that `documentId` actually belongs to `id` — without that
// second check, a staff session could view any application's documents by
// swapping the `[id]` segment in the URL while keeping a `documentId` from
// a different application (the IDOR class of bug).
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/admin/verification/applications/[id]/documents/[documentId]">,
) {
  const staff = await requireAdminSession(request);
  if (!staff.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: staff.status });
  }

  const { id, documentId } = await params;

  const document = await db
    .selectFrom("verificationDocument")
    .select(["storageKey", "fileName", "contentType"])
    .where("id", "=", documentId)
    .where("applicationId", "=", id)
    .executeTakeFirst();

  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const file = await downloadVerificationDocument(document.storageKey);
  if (!file) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  await logVerificationAudit({
    applicationId: id,
    actorId: staff.adminId,
    action: "document_viewed",
    detail: documentId,
  });

  // Images render inline (safe in a browser, and lets staff preview
  // without a download round trip); a PDF always forces a download —
  // rendering an arbitrary uploaded PDF inline is a more debated browser
  // attack surface than an image is, so `attachment` is the safer default
  // for that type specifically.
  const disposition = document.contentType === "application/pdf" ? "attachment" : "inline";

  return new NextResponse(Buffer.from(file.body), {
    headers: {
      "Content-Type": document.contentType,
      "Content-Disposition": `${disposition}; filename="${escapeForContentDisposition(document.fileName)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
