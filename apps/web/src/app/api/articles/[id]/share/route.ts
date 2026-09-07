import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// A reader handed this article to someone outside Bookween. It is the
// strongest thing they can do with a piece short of writing one, and
// until 0073 it was the one engagement signal nothing recorded.
//
// One row per (user, post) — sharing the same article twice is the same
// statement, not a louder one, so the composite PK swallows the repeat.
// That also makes this safe to fire on every share button press.
//
// Only counts what a signed-in reader shares: a guest has no feed to
// personalise and no identity to attribute reach to.
export async function POST(request: Request, { params }: RouteContext<"/api/articles/[id]/share">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.reaction, session.user.id);
  if (limited) return limited;

  const { id: postId } = await params;
  const post = await db
    .selectFrom("post")
    .select("id")
    .where("id", "=", postId)
    .where("publishedAt", "is not", null)
    .executeTakeFirst();

  if (!post) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  await db
    .insertInto("postShare")
    .values({ postId, userId: session.user.id })
    .onConflict((oc) => oc.columns(["userId", "postId"]).doNothing())
    .execute();

  return NextResponse.json({ ok: true });
}
