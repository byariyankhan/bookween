import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { deletePostRows, postImageUrls } from "@/server/content-removal";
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

// The full cleanup lives in server/content-removal.ts, shared with the
// moderation remove action — one definition of "this post is gone", inside
// a transaction so a failure partway through can't leave the post deleted
// but its comments still around, or vice versa.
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
    await deletePostRows(trx, id);
  });

  // Storage cleanup happens after the DB transaction commits, and its
  // failure doesn't fail the request — the post is already gone from the
  // app either way, and an orphaned R2 object on a transient storage error
  // is a smaller problem than telling the user their delete failed when it
  // actually succeeded.
  if (post) {
    await deletePublicObjects(postImageUrls(post)).catch(() => {});
  }

  return NextResponse.json({ ok: true });
}
