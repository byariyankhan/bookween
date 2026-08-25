import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// Session doesn't carry `profile.code` itself (it's a separate app table,
// not a Better-Auth `additionalFields` column on `user`) — this is the one
// place a client component needs it just to link "you" to your own real
// profile (see ProfileMenu).
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await db
    .selectFrom("profile")
    .select(["code", "verifiedCategory"])
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  // verifiedCategory rides along for the caller's own header/menu badge
  // (WriterBadge renders nothing for null) — same query, no extra trip.
  return NextResponse.json({
    code: profile?.code ?? null,
    verifiedCategory: profile?.verifiedCategory ?? null,
  });
}
