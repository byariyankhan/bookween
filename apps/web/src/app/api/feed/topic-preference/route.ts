import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { articleMatchTags } from "@/lib/taxonomy";

// "More like this" / "Less like this" (0073) — the reader's explicit
// topic controls, expressed against an ARTICLE and stored against its
// TOPICS:
//   { postId, state: "more" } — boost this article's topics for them.
//   { postId, state: "less" } — demote them (never a hard filter).
//   DELETE { postId }         — the undo for both.
//
// The client sends only a postId; the tags come from the post row here.
// That is deliberate — a client that could name its own tags could write
// arbitrary strings into a reader's profile, and this way the control can
// never disagree with what the article is actually filed under.
//
// Which tags: the article's topic tags plus its primary category
// (articleMatchTags — the same set the ranker matches on, so what the
// reader is shown to be adjusting is exactly what moves). The primary is
// broad, but it is also the only tag a sparsely tagged article has, and
// leaving it out would make the control silently do nothing there.
function tagsForPost(post: { primaryCategory: string | null; topicTags: string[] }): string[] {
  return [...articleMatchTags(post.primaryCategory, post.topicTags)];
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { postId?: unknown; state?: unknown };
  const postId = typeof body.postId === "string" ? body.postId : "";
  const state = body.state === "more" || body.state === "less" ? body.state : null;
  if (!postId || !state) {
    return NextResponse.json(
      { error: "postId and state ('more' | 'less') are required" },
      { status: 400 },
    );
  }

  const post = await db
    .selectFrom("post")
    .select(["id", "primaryCategory", "topicTags"])
    .where("id", "=", postId)
    .where("publishedAt", "is not", null)
    .executeTakeFirst();
  if (!post) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  const tags = tagsForPost(post);
  if (tags.length === 0) {
    // An untagged article carries no topic to have an opinion about.
    return NextResponse.json({ ok: true, state: null, tags: [] });
  }

  await db
    .insertInto("feedTopicPreference")
    .values(tags.map((tag) => ({ userId: session.user.id, tag, state })))
    .onConflict((oc) =>
      oc.columns(["userId", "tag"]).doUpdateSet({ state, createdAt: new Date() }),
    )
    .execute();

  return NextResponse.json({ ok: true, state, tags });
}

export async function DELETE(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { postId?: unknown };
  const postId = typeof body.postId === "string" ? body.postId : "";
  if (!postId) {
    return NextResponse.json({ error: "postId is required" }, { status: 400 });
  }

  const post = await db
    .selectFrom("post")
    .select(["id", "primaryCategory", "topicTags"])
    .where("id", "=", postId)
    .executeTakeFirst();
  if (!post) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  const tags = tagsForPost(post);
  if (tags.length > 0) {
    await db
      .deleteFrom("feedTopicPreference")
      .where("userId", "=", session.user.id)
      .where("tag", "in", tags)
      .execute();
  }

  return NextResponse.json({ ok: true, state: null, tags });
}
