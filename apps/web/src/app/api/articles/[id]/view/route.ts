import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// Deliberately no auth requirement — anonymous, logged-out visitors should
// count as views too (that's the whole point of a public article's view
// count). Session is only consulted to exclude the author's own views from
// their own count, matching how most publishing platforms define "views."
//
// "Have we already counted this visitor for this post" is race-safe because
// of two things together: the client sends a stable `visitorId` it
// generated itself via synchronous localStorage (see ViewTracker — a
// cookie-based id has a real race between two near-simultaneous requests,
// confirmed happening in practice), and the actual de-dupe here relies on
// the database's own uniqueness constraint (`postView`'s composite primary
// key + `ON CONFLICT DO NOTHING`) rather than a read-then-write check in
// application code.
export async function POST(request: Request, { params }: RouteContext<"/api/articles/[id]/view">) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const visitorId = typeof body?.visitorId === "string" ? body.visitorId.trim() : "";
  if (!visitorId) {
    return NextResponse.json({ error: "visitorId is required" }, { status: 400 });
  }

  const post = await db
    .selectFrom("post")
    .select("authorId")
    .where("id", "=", id)
    .where("publishedAt", "is not", null)
    .executeTakeFirst();

  if (!post) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  const session = await auth.api.getSession({ headers: request.headers });

  // Real per-account read, distinct from the anonymous visitorId-based view
  // count below — powers the followed-writers sidebar's unread count, which
  // needs to know whether *this signed-in user* has read a post, not just
  // whether *some browser* has. Recorded regardless of the author-check
  // below (harmless no-op for an author reading their own post — you can't
  // follow yourself, so it never affects anything).
  if (session) {
    await db
      .insertInto("postRead")
      .values({ postId: id, userId: session.user.id })
      .onConflict((oc) => oc.columns(["postId", "userId"]).doNothing())
      .execute();
  }

  if (session?.user.id === post.authorId) {
    return NextResponse.json({ counted: false });
  }

  const inserted = await db
    .insertInto("postView")
    .values({ postId: id, visitorId })
    .onConflict((oc) => oc.columns(["postId", "visitorId"]).doNothing())
    .returning("postId")
    .executeTakeFirst();

  if (inserted) {
    await db
      .updateTable("post")
      .set((eb) => ({ viewCount: eb("viewCount", "+", 1) }))
      .where("id", "=", id)
      .execute();
  }

  return NextResponse.json({ counted: Boolean(inserted) });
}
