import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { createNotification } from "@/server/notifications";
import { db } from "@/server/db/client";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

type ReactionValue = "like" | "dislike";

function parseValue(body: unknown): ReactionValue | null | undefined {
  if (!body || typeof body !== "object" || !("value" in body)) return undefined;
  const value = (body as { value: unknown }).value;
  if (value === null) return null;
  if (value === "like" || value === "dislike") return value;
  return undefined;
}

// Toggling like/dislike on an article. One row per (post, user) in
// `postReaction` — switching between like/dislike/neutral is an
// upsert/delete on that composite PK. `post.likeCount` is the fast,
// denormalized number every card/page actually reads (same pattern as
// `viewCount`); dislikes aren't shown as a public count, matching the
// supplied design, so there's no equivalent counter for them.
export async function PUT(request: Request, { params }: RouteContext<"/api/articles/[id]/reaction">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.reaction, session.user.id);
  if (limited) return limited;

  const { id: postId } = await params;
  const body = await request.json().catch(() => null);
  const value = parseValue(body);
  if (value === undefined) {
    return NextResponse.json({ error: "value must be \"like\", \"dislike\", or null" }, { status: 400 });
  }

  const post = await db
    .selectFrom("post")
    .select(["authorId"])
    .where("id", "=", postId)
    .where("publishedAt", "is not", null)
    .executeTakeFirst();

  if (!post) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  const likeCount = await db.transaction().execute(async (trx) => {
    const existing = await trx
      .selectFrom("postReaction")
      .select("value")
      .where("postId", "=", postId)
      .where("userId", "=", session.user.id)
      .executeTakeFirst();

    if (value === null) {
      await trx
        .deleteFrom("postReaction")
        .where("postId", "=", postId)
        .where("userId", "=", session.user.id)
        .execute();
    } else {
      await trx
        .insertInto("postReaction")
        .values({ postId, userId: session.user.id, value })
        .onConflict((oc) => oc.columns(["postId", "userId"]).doUpdateSet({ value }))
        .execute();
    }

    const wasLike = existing?.value === "like";
    const isLike = value === "like";
    const delta = (isLike ? 1 : 0) - (wasLike ? 1 : 0);

    if (delta !== 0) {
      await trx
        .updateTable("post")
        .set((eb) => ({ likeCount: eb("likeCount", "+", delta) }))
        .where("id", "=", postId)
        .execute();
    }

    const updated = await trx
      .selectFrom("post")
      .select("likeCount")
      .where("id", "=", postId)
      .executeTakeFirstOrThrow();

    return updated.likeCount;
  });

  if (value === "like") {
    await createNotification({
      recipientId: post.authorId,
      actorId: session.user.id,
      type: "like",
      postId,
    });
  }

  return NextResponse.json({ value, likeCount });
}
