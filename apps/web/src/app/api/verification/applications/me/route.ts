import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// Real backing for the previously-hardcoded verify-author-pending/submitted
// and account-update/account-rejected screens — the caller's own latest
// application, nothing more (no other user's application is ever
// reachable through this route; it's always scoped to the session).
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const application = await db
    .selectFrom("verificationApplication")
    .select(["id", "category", "status", "decisionReason", "createdAt", "reviewedAt"])
    .where("userId", "=", session.user.id)
    .orderBy("createdAt", "desc")
    .executeTakeFirst();

  const profile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  // Category values are slugs now (0042) — resolve the display names so
  // the status screens never have to show a raw slug.
  const slugs = [application?.category, profile?.verifiedCategory].filter(
    (value): value is string => Boolean(value),
  );
  const categoryRows = slugs.length
    ? await db
        .selectFrom("verificationCategory")
        .select(["slug", "name", "publicLabel"])
        .where("slug", "in", slugs)
        .execute()
    : [];
  const labelFor = (slug: string | null | undefined) =>
    categoryRows.find((row) => row.slug === slug) ?? null;

  return NextResponse.json({
    application: application
      ? { ...application, categoryName: labelFor(application.category)?.name ?? application.category }
      : null,
    verifiedCategory: profile?.verifiedCategory ?? null,
    verifiedCategoryLabel: labelFor(profile?.verifiedCategory)?.publicLabel ?? null,
  });
}
