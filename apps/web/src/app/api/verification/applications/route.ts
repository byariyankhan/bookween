import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { MAX_VERIFICATION_DOCUMENTS_PER_APPLICATION } from "@/lib/uploads";
import { getVerificationCategory } from "@/server/verification-categories";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { logVerificationAudit } from "@/server/verification-audit";

const MAX_NOTES_LENGTH = 1000;

function isUniqueViolation(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "23505");
}

// Creates the application and, in the same transaction, attaches whatever
// already-uploaded documents (via POST /api/verification/documents) the
// caller references — verifying real ownership of each one first. A
// `documentId` that doesn't exist, wasn't uploaded by this same session,
// or is already attached to a different application is rejected outright;
// without this check a user could reference someone else's uploaded
// document id (or one already used on another submission) just by
// guessing/reusing it.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = (await request.json()) as {
    category?: unknown;
    notes?: unknown;
    documentIds?: unknown;
  };

  // Category identity is a DB row now (0042), read fresh per submission
  // — staff closing or deactivating a category from the admin panel
  // stops new applications immediately, no deploy needed.
  const category =
    typeof body.category === "string" ? await getVerificationCategory(body.category) : null;
  if (!category || !category.isActive || !category.applicationsOpen) {
    return NextResponse.json(
      { error: "Choose a category that's currently accepting applications." },
      { status: 400 },
    );
  }
  if (typeof body.notes !== "string" || body.notes.trim().length === 0) {
    return NextResponse.json({ error: "Add a short note about your work." }, { status: 400 });
  }
  if (body.notes.length > MAX_NOTES_LENGTH) {
    return NextResponse.json(
      { error: `Notes must be ${MAX_NOTES_LENGTH} characters or fewer.` },
      { status: 400 },
    );
  }
  if (
    !Array.isArray(body.documentIds) ||
    !body.documentIds.every((id): id is string => typeof id === "string") ||
    body.documentIds.length > MAX_VERIFICATION_DOCUMENTS_PER_APPLICATION
  ) {
    return NextResponse.json({ error: "Invalid documents." }, { status: 400 });
  }
  const documentIds = [...new Set(body.documentIds)];

  const profile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (profile?.verifiedCategory) {
    return NextResponse.json(
      { error: "This account is already verified." },
      { status: 409 },
    );
  }

  const existingPending = await db
    .selectFrom("verificationApplication")
    .select("id")
    .where("userId", "=", session.user.id)
    .where("status", "=", "pending")
    .executeTakeFirst();
  if (existingPending) {
    return NextResponse.json(
      { error: "You already have an application under review." },
      { status: 409 },
    );
  }

  if (documentIds.length > 0) {
    const ownedDocuments = await db
      .selectFrom("verificationDocument")
      .select("id")
      .where("id", "in", documentIds)
      .where("uploaderId", "=", session.user.id)
      .where("applicationId", "is", null)
      .execute();
    if (ownedDocuments.length !== documentIds.length) {
      return NextResponse.json(
        { error: "One or more documents couldn't be attached — try uploading again." },
        { status: 400 },
      );
    }
  }

  const id = uuidv7();

  try {
    await db.transaction().execute(async (trx) => {
      await trx
        .insertInto("verificationApplication")
        .values({
          id,
          userId: session.user.id,
          category: category.slug,
          notes: (body.notes as string).trim(),
          status: "pending",
        })
        .execute();

      if (documentIds.length > 0) {
        await trx
          .updateTable("verificationDocument")
          .set({ applicationId: id })
          .where("id", "in", documentIds)
          .where("uploaderId", "=", session.user.id)
          .where("applicationId", "is", null)
          .execute();
      }
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "You already have an application under review." },
        { status: 409 },
      );
    }
    throw error;
  }

  await logVerificationAudit({ applicationId: id, actorId: session.user.id, action: "submitted" });

  return NextResponse.json({ id, status: "pending" });
}
