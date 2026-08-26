import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { requireAdminSession } from "@/server/admin-auth";
import { deletePostRows, postImageUrls } from "@/server/content-removal";
import { db } from "@/server/db/client";
import { deletePublicObjects } from "@/server/storage";

// Direct admin removal from the Articles screen. Same definition of "this
// post is gone" as the author's own delete and the moderation remove
// (content-removal.ts — full cascade + stored R2 images), and the author is
// never left guessing: a `content_removed` notification lands exactly like
// the reports flow's, with the title as the excerpt. Unlike the reports
// remove, there are no reports to resolve here — this is the founder's
// direct action on content that may never have been reported.
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  const result = await db.transaction().execute(async (trx) => {
    const post = await trx
      .selectFrom("post")
      .select(["id", "title", "authorId", "coverImageUrl", "content", "publishedAt"])
      .where("id", "=", id)
      .executeTakeFirst();
    if (!post) return null;

    const imageUrls = postImageUrls(post);
    // deletePostRows clears every notification pointing at the post, so the
    // outcome notification is inserted afterwards (same ordering rule as the
    // reports remove flow).
    await deletePostRows(trx, post.id);
    await trx
      .insertInto("notification")
      .values({
        id: uuidv7(),
        recipientId: post.authorId,
        actorId: post.authorId,
        type: "content_removed",
        postId: post.id,
        commentBody: post.title.slice(0, 180) || null,
      })
      .execute();

    return { imageUrls };
  });

  if (!result) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  // After the transaction commits — an orphaned object on a transient
  // storage error is a smaller problem than reporting a failed delete that
  // actually succeeded.
  if (result.imageUrls.length > 0) {
    try {
      await deletePublicObjects(result.imageUrls);
    } catch (error) {
      console.error("[admin-article-delete] storage cleanup failed", error);
    }
  }

  return NextResponse.json({ ok: true });
}
