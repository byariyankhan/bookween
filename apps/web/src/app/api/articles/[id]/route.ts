import { NextResponse } from "next/server";
import { extractImageUrls } from "@/lib/tiptap-content";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { deletePublicObjects } from "@/server/storage";

async function getOwnedPost(id: string, userId: string) {
  const post = await db
    .selectFrom("post")
    .select(["id", "authorId"])
    .where("id", "=", id)
    .executeTakeFirst();

  return post && post.authorId === userId ? post : null;
}

// Cover-image-only edit, for the quick "change cover" action on a profile's
// own article cards — deliberately narrow (unlike the full editor's
// PUT .../draft) so it can't accidentally blank out title/content the way
// sending a partial body to that endpoint would.
export async function PATCH(request: Request, { params }: RouteContext<"/api/articles/[id]">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  const owned = await getOwnedPost(id, session.user.id);
  if (!owned) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body.coverImageUrl !== "string") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  await db
    .updateTable("post")
    .set({ coverImageUrl: body.coverImageUrl, updatedAt: new Date() })
    .where("id", "=", id)
    .execute();

  return NextResponse.json({ coverImageUrl: body.coverImageUrl });
}

// No FK/cascade exists on any `postId` column (comment, commentLike via
// comment.id, bookmark, postView, postRead, postReaction, notification) —
// deleting a post without also clearing these leaves orphaned rows other
// pages would otherwise have to defend against (e.g. a bookmark pointing at
// a post that no longer exists). Done inside a transaction so a failure
// partway through can't leave the post gone but its comments still around,
// or vice versa.
export async function DELETE(request: Request, { params }: RouteContext<"/api/articles/[id]">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  const owned = await getOwnedPost(id, session.user.id);
  if (!owned) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  const post = await db
    .selectFrom("post")
    .select(["coverImageUrl", "content"])
    .where("id", "=", id)
    .executeTakeFirst();

  await db.transaction().execute(async (trx) => {
    const comments = await trx
      .selectFrom("comment")
      .select("id")
      .where("postId", "=", id)
      .execute();

    if (comments.length > 0) {
      await trx
        .deleteFrom("commentLike")
        .where(
          "commentId",
          "in",
          comments.map((comment) => comment.id),
        )
        .execute();
    }

    await trx.deleteFrom("comment").where("postId", "=", id).execute();
    await trx.deleteFrom("bookmark").where("postId", "=", id).execute();
    await trx.deleteFrom("postView").where("postId", "=", id).execute();
    await trx.deleteFrom("postRead").where("postId", "=", id).execute();
    await trx.deleteFrom("postReaction").where("postId", "=", id).execute();
    await trx.deleteFrom("notification").where("postId", "=", id).execute();
    await trx.deleteFrom("post").where("id", "=", id).execute();
  });

  // Storage cleanup happens after the DB transaction commits, and its
  // failure doesn't fail the request — the post is already gone from the
  // app either way, and an orphaned R2 object on a transient storage error
  // is a smaller problem than telling the user their delete failed when it
  // actually succeeded.
  if (post) {
    const imageUrls = [...(post.coverImageUrl ? [post.coverImageUrl] : []), ...extractImageUrls(post.content)];
    await deletePublicObjects(imageUrls).catch(() => {});
  }

  return NextResponse.json({ ok: true });
}
