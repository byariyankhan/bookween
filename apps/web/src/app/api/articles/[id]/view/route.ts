import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { rememberSeenLanguage } from "@/server/visitor-language";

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
    .select(["id", "language"])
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

  // What a signed-out visitor has actually read is the strongest signal we
  // have about which languages to compose their home feed in — stronger
  // than their country or their browser's locale, both of which are wrong
  // for exactly the readers who need us most (see lib/visitor-language.ts).
  // It rides along on a request that already has the post in hand, so it
  // costs no extra query, and it lives in that browser's own cookie: no
  // row, no profile, nothing recorded about who read what. Signed-in
  // readers are excluded — they have chosen their languages for real.
  if (!session) await rememberSeenLanguage(post.language);

  await db
    .updateTable("post")
    .set((eb) => ({ viewCount: eb("viewCount", "+", 1) }))
    .where("id", "=", id)
    .execute();

  return NextResponse.json({ counted: true });
}
