import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// Every view counts, including repeat visits from the same person and the
// author's own views on their own post — deliberately not deduplicated, per
// the user's explicit call: a new, low-traffic site benefits more from a
// view count that reflects real activity (including the author's own reads)
// than from an undercounted "unique visitors only" number. This replaced an
// earlier version that deduplicated per anonymous visitor (via a dropped
// `postView` table, see 0022_drop_post_view.ts) and excluded the author —
// if that stricter definition is ever wanted again, it needs a real table
// back, not just re-adding a check here.
export async function POST(request: Request, { params }: RouteContext<"/api/articles/[id]/view">) {
  const { id } = await params;

  const post = await db
    .selectFrom("post")
    .select("id")
    .where("id", "=", id)
    .where("publishedAt", "is not", null)
    .executeTakeFirst();

  if (!post) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  // Real per-account read, distinct from the raw view count above — powers
  // the followed-writers sidebar's unread count, which needs to know
  // whether *this signed-in user* has read a post at all (once is enough),
  // not how many times the page loaded.
  const session = await auth.api.getSession({ headers: request.headers });
  if (session) {
    await db
      .insertInto("postRead")
      .values({ postId: id, userId: session.user.id })
      .onConflict((oc) => oc.columns(["postId", "userId"]).doNothing())
      .execute();
  }

  await db
    .updateTable("post")
    .set((eb) => ({ viewCount: eb("viewCount", "+", 1) }))
    .where("id", "=", id)
    .execute();

  return NextResponse.json({ counted: true });
}
