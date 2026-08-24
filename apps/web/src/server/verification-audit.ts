import { uuidv7 } from "uuidv7";
import { db } from "@/server/db/client";

export type VerificationAuditAction =
  | "submitted"
  | "document_uploaded"
  | "document_viewed"
  | "approved"
  | "rejected"
  | "access_denied";

// Append-only — nothing in this codebase ever updates or deletes a row
// here. Best-effort: a logging failure should never block the real action
// it's describing, so callers fire this without awaiting it into a
// response-blocking path (it's still awaited itself, just not allowed to
// throw past this function).
export async function logVerificationAudit(input: {
  applicationId?: string | null;
  actorId: string;
  action: VerificationAuditAction;
  detail?: string | null;
}): Promise<void> {
  try {
    await db
      .insertInto("verificationAuditLog")
      .values({
        id: uuidv7(),
        applicationId: input.applicationId ?? null,
        actorId: input.actorId,
        action: input.action,
        detail: input.detail ?? null,
      })
      .execute();
  } catch {
    // Never let audit-log failure take down the real request.
  }
}
