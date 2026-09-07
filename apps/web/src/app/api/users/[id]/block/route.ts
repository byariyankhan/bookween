import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// Block a user. Blocking severs the relationship in one transaction:
// delete any follow (both directions), any friend request/friendship,
// and any 1:1 conversation + its messages between the two — a blocked
// person keeps no thread and no connection. The block row itself is what
// stops future messaging/follow/friend (checked in those routes).
export async function POST(request: Request, { params }: RouteContext<"/api/users/[id]/block">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // Same policy — and deliberately the same BUCKET — as follow and friend:
  // blocking is a relationship mutation, and this one is the expensive
  // shape of it. The transaction below deletes follows both ways, the
  // friendship, and the whole shared conversation with all its messages.
  //
  // POST and DELETE share the budget on purpose: the abuse pattern here is
  // block/unblock toggling, and a limit that each verb could spend
  // separately would leave that loop running at twice the intended rate.
  //
  // After the session check, before any read: an anonymous caller must not
  // spend someone's slot, and the limit has to bite before the database
  // work, not after it (server/writer-gate.ts states the same ordering).
  const limited = await enforceRateLimit(request, RATE_LIMITS.relationship, session.user.id);
  if (limited) return limited;

  const { id } = await params;
  if (id === session.user.id) {
    return NextResponse.json({ error: "You can't block yourself." }, { status: 400 });
  }

  const target = await db.selectFrom("user").select("id").where("id", "=", id).executeTakeFirst();
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const me = session.user.id;

  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto("userBlock")
      .values({ blockerId: me, blockedId: id })
      .onConflict((oc) => oc.columns(["blockerId", "blockedId"]).doNothing())
      .execute();

    await trx
      .deleteFrom("follow")
      .where((eb) =>
        eb.or([
          eb.and([eb("followerId", "=", me), eb("followingId", "=", id)]),
          eb.and([eb("followerId", "=", id), eb("followingId", "=", me)]),
        ]),
      )
      .execute();

    await trx
      .deleteFrom("friendRequest")
      .where((eb) =>
        eb.or([
          eb.and([eb("requesterId", "=", me), eb("addresseeId", "=", id)]),
          eb.and([eb("requesterId", "=", id), eb("addresseeId", "=", me)]),
        ]),
      )
      .execute();

    // The 1:1 conversation both are participants of (if any) — delete its
    // messages and the conversation itself.
    const shared = await trx
      .selectFrom("conversationParticipant as a")
      .innerJoin("conversationParticipant as b", "b.conversationId", "a.conversationId")
      .select("a.conversationId")
      .where("a.userId", "=", me)
      .where("b.userId", "=", id)
      .execute();
    const conversationIds = shared.map((row) => row.conversationId);
    if (conversationIds.length > 0) {
      await trx.deleteFrom("message").where("conversationId", "in", conversationIds).execute();
      await trx
        .deleteFrom("conversationParticipant")
        .where("conversationId", "in", conversationIds)
        .execute();
      await trx.deleteFrom("conversation").where("id", "in", conversationIds).execute();
    }
  });

  return NextResponse.json({ blocked: true });
}

// Unblock — just removes the block row. The severed follow/friendship
// isn't restored (there's nothing to restore to); they can reconnect
// normally afterward.
export async function DELETE(request: Request, { params }: RouteContext<"/api/users/[id]/block">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // The other half of the shared budget described on POST above.
  const limited = await enforceRateLimit(request, RATE_LIMITS.relationship, session.user.id);
  if (limited) return limited;

  const { id } = await params;
  await db
    .deleteFrom("userBlock")
    .where("blockerId", "=", session.user.id)
    .where("blockedId", "=", id)
    .execute();

  return NextResponse.json({ blocked: false });
}
