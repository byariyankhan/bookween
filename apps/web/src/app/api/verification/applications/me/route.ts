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

  return NextResponse.json({
    application: application ?? null,
    verifiedCategory: profile?.verifiedCategory ?? null,
  });
}
