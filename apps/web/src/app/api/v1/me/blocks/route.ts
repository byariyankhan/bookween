import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// Who the caller has blocked — what /settings/blocked lists.
//
// POST and DELETE /api/users/[id]/block have existed since blocking did; the
// list did not, so an app could block someone and then had no way to show the
// reader who they had blocked, let alone undo it.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json(
      { error: "Not authenticated", code: "NOT_AUTHENTICATED" },
      { status: 401 },
    );
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session.user.id);
  if (limited) return limited;

  const rows = await db
    .selectFrom("userBlock")
    .innerJoin("user", "user.id", "userBlock.blockedId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select([
      "user.id as id",
      "user.name as name",
      "user.image as image",
      "profile.code as code",
      "userBlock.createdAt as blockedAt",
    ])
    .where("userBlock.blockerId", "=", session.user.id)
    .orderBy("userBlock.createdAt", "desc")
    .execute();

  return NextResponse.json({
    blocked: rows.map((row) => ({
      id: row.id,
      name: row.name,
      image: row.image,
      // Null when that account never got a profile code: the row still
      // shows, it just has no profile to open.
      code: row.code,
      blockedAt: new Date(row.blockedAt).toISOString(),
    })),
  });
}
