import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { createNotification } from "@/server/notifications";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

export async function POST(request: Request, { params }: RouteContext<"/api/comments/[id]/like">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.reaction, session.user.id);
  if (limited) return limited;

  const { id } = await params;
  const comment = await db
    .selectFrom("comment")
    .select(["id", "authorId", "postId", "body"])
    .where("id", "=", id)
    .executeTakeFirst();
  if (!comment) {
    return NextResponse.json({ error: "Comment not found" }, { status: 404 });
  }

  const inserted = await db
    .insertInto("commentLike")
    .values({ userId: session.user.id, commentId: id })
    .onConflict((oc) => oc.columns(["userId", "commentId"]).doNothing())
    .returning("userId")
    .executeTakeFirst();

  if (inserted) {
    await createNotification({
      recipientId: comment.authorId,
      actorId: session.user.id,
      type: "like",
      postId: comment.postId,
      commentBody: comment.body,
    });
  }

  return NextResponse.json({ liked: true });
}

export async function DELETE(request: Request, { params }: RouteContext<"/api/comments/[id]/like">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  await db
    .deleteFrom("commentLike")
    .where("userId", "=", session.user.id)
    .where("commentId", "=", id)
    .execute();

  return NextResponse.json({ liked: false });
}
