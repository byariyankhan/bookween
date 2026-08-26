import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getFriendStatus } from "@/server/friends";
import { createNotification } from "@/server/notifications";
import { isBlockedEitherWay } from "@/server/blocks";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// One endpoint handles both "send a new request" and "accept an incoming
// one" — the client always POSTs regardless of which action the button is
// currently showing; the server derives the real transition from whatever
// row (if any) actually exists between these two users, never from a
// client-sent status. That's what makes this non-bypassable: a request
// can't be un-declined, re-sent as a duplicate, or accepted by someone who
// isn't its real addressee, because every branch below re-reads the
// authoritative row first instead of trusting what the caller claims.
export async function POST(request: Request, { params }: RouteContext<"/api/friends/[userId]">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.relationship, session.user.id);
  if (limited) return limited;

  const { userId } = await params;
  if (userId === session.user.id) {
    return NextResponse.json({ error: "Can't friend yourself" }, { status: 400 });
  }

  const target = await db.selectFrom("user").select("id").where("id", "=", userId).executeTakeFirst();
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // The strict role rule (founder, 2026-08-25, refined same day): nobody
  // can SEND a friend request TO a writer — writers are followed, not
  // friended. But a writer may keep existing friendships, may accept an
  // already-pending request, and may themselves send requests to
  // readers. So the only blocked direction is a NEW request whose target
  // is a writer — checked fresh from the DB right before the new-request
  // branch below (the accept/idempotent branches above it stay open).
  if (await isBlockedEitherWay(session.user.id, userId)) {
    return NextResponse.json({ error: "You can't send this user a friend request." }, { status: 400 });
  }

  const targetProfile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", userId)
    .executeTakeFirst();
  const targetIsWriter = Boolean(targetProfile?.verifiedCategory);

  const existing = await db
    .selectFrom("friendRequest")
    .select(["requesterId", "addresseeId", "status"])
    .where((eb) =>
      eb.or([
        eb.and([eb("requesterId", "=", session.user.id), eb("addresseeId", "=", userId)]),
        eb.and([eb("requesterId", "=", userId), eb("addresseeId", "=", session.user.id)]),
      ]),
    )
    .executeTakeFirst();

  // Already friends, or I already sent a pending request — idempotent,
  // no-op response. A duplicate click (or a retried/replayed request)
  // can't create a second row or move the relationship backward.
  if (existing?.status === "accepted") {
    return NextResponse.json({ status: "friends" });
  }
  if (existing && existing.requesterId === session.user.id) {
    return NextResponse.json({ status: "pending-sent" });
  }

  // They already sent *me* a pending request — clicking "Add Friend" here
  // is the real Accept action, not a second, competing request.
  if (existing && existing.requesterId === userId) {
    const accepted = await db
      .updateTable("friendRequest")
      .set({ status: "accepted", respondedAt: new Date() })
      .where("requesterId", "=", userId)
      .where("addresseeId", "=", session.user.id)
      .where("status", "=", "pending")
      .returning("requesterId")
      .executeTakeFirst();

    // Someone else's concurrent request already resolved this row (e.g. it
    // was declined a moment ago) — re-check rather than assume success.
    if (!accepted) {
      return NextResponse.json({ status: "none" });
    }

    await createNotification({ recipientId: userId, actorId: session.user.id, type: "friend_accept" });
    return NextResponse.json({ status: "friends" });
  }

  // A brand-new request — the one branch the writer rule blocks.
  if (targetIsWriter) {
    return NextResponse.json(
      { error: "Writers can't receive friend requests — follow them instead." },
      { status: 400 },
    );
  }

  const inserted = await db
    .insertInto("friendRequest")
    .values({ requesterId: session.user.id, addresseeId: userId, status: "pending" })
    .onConflict((oc) => oc.columns(["requesterId", "addresseeId"]).doNothing())
    .returning("requesterId")
    .executeTakeFirst();

  if (inserted) {
    await createNotification({ recipientId: userId, actorId: session.user.id, type: "friend_request" });
  }

  return NextResponse.json({ status: "pending-sent" });
}

// Covers cancel (a request I sent), decline (a request I received), and
// unfriend (an accepted pair) — all three are the same operation from the
// server's point of view: delete whatever row exists between these two
// users. Only a party to that row can ever remove it — a third party
// passing someone else's userId here just deletes nothing, it can never
// reach into a relationship it isn't part of.
//
// `?pendingOnly=1` scopes the delete to a still-`pending` row — the
// decline path for a notification's inline Cancel button. Without it, a
// Cancel clicked on a stale notification (the request was accepted moments
// earlier, e.g. in another tab) would silently delete the now-real
// friendship. The status check lives in the DELETE's own WHERE clause, so
// it's atomic — no read-then-delete race window.
export async function DELETE(request: Request, { params }: RouteContext<"/api/friends/[userId]">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { userId } = await params;
  const pendingOnly = new URL(request.url).searchParams.get("pendingOnly") === "1";

  let query = db
    .deleteFrom("friendRequest")
    .where((eb) =>
      eb.or([
        eb.and([eb("requesterId", "=", session.user.id), eb("addresseeId", "=", userId)]),
        eb.and([eb("requesterId", "=", userId), eb("addresseeId", "=", session.user.id)]),
      ]),
    );
  if (pendingOnly) {
    query = query.where("status", "=", "pending");
  }
  const deleted = await query.returning("requesterId").executeTakeFirst();

  // With pendingOnly, matching zero rows means the request was already
  // resolved (likely accepted) — report the real current state so the
  // client can reconcile instead of assuming the decline went through.
  if (pendingOnly && !deleted) {
    const current = await getFriendStatus(session.user.id, userId);
    return NextResponse.json({ status: current });
  }

  return NextResponse.json({ status: "none" });
}
