import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { createNotification } from "@/server/notifications";
import { isBlockedEitherWay } from "@/server/blocks";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

export async function POST(request: Request, { params }: RouteContext<"/api/follow/[userId]">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.relationship, session.user.id);
  if (limited) return limited;

  const { userId } = await params;
  if (userId === session.user.id) {
    return NextResponse.json({ error: "Can't follow yourself" }, { status: 400 });
  }

  const target = await db.selectFrom("user").select("id").where("id", "=", userId).executeTakeFirst();
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // The strict role rule (founder, 2026-08-25): Follow is a WRITER
  // relationship only — a Reader can never be followed (Readers connect
  // as friends instead). Checked fresh from the DB, so no UI state can
  // route around it.
  if (await isBlockedEitherWay(session.user.id, userId)) {
    return NextResponse.json({ error: "You can't follow this user." }, { status: 400 });
  }

  const targetProfile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", userId)
    .executeTakeFirst();
  if (!targetProfile?.verifiedCategory) {
    return NextResponse.json(
      { error: "Only writers can be followed — connect with readers as friends instead." },
      { status: 400 },
    );
  }

  const inserted = await db
    .insertInto("follow")
    .values({ followerId: session.user.id, followingId: userId })
    .onConflict((oc) => oc.columns(["followerId", "followingId"]).doNothing())
    .returning("followerId")
    .executeTakeFirst();

  // Only notify on a real new follow — `onConflict().doNothing()` means a
  // repeat POST (already following, e.g. a double-click) returns nothing
  // back, and that shouldn't produce a second "X followed you".
  if (inserted) {
    await createNotification({
      recipientId: userId,
      actorId: session.user.id,
      type: "follow",
    });
  }

  return NextResponse.json({ following: true });
}

export async function DELETE(request: Request, { params }: RouteContext<"/api/follow/[userId]">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { userId } = await params;

  await db
    .deleteFrom("follow")
    .where("followerId", "=", session.user.id)
    .where("followingId", "=", userId)
    .execute();

  return NextResponse.json({ following: false });
}
