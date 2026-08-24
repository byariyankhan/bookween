import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// Sets which of the caller's folders a bookmarked article belongs to —
// replace semantics (the body's folderIds becomes the complete
// membership). Every id is verified against the caller's own data: the
// bookmark must be theirs and every folder must be theirs, so no one can
// file things into (or probe for) someone else's folders.
export async function PUT(request: Request, { params }: RouteContext<"/api/bookmarks/[postId]/folders">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { postId } = await params;
  const body = (await request.json()) as { folderIds?: unknown };
  if (
    !Array.isArray(body.folderIds) ||
    body.folderIds.length > 50 ||
    !body.folderIds.every((id): id is string => typeof id === "string")
  ) {
    return NextResponse.json({ error: "Invalid folders." }, { status: 400 });
  }
  const folderIds = [...new Set(body.folderIds)];

  const bookmark = await db
    .selectFrom("bookmark")
    .select("postId")
    .where("userId", "=", session.user.id)
    .where("postId", "=", postId)
    .executeTakeFirst();
  if (!bookmark) {
    return NextResponse.json({ error: "Bookmark not found." }, { status: 404 });
  }

  if (folderIds.length > 0) {
    const owned = await db
      .selectFrom("bookmarkFolder")
      .select("id")
      .where("id", "in", folderIds)
      .where("userId", "=", session.user.id)
      .execute();
    if (owned.length !== folderIds.length) {
      return NextResponse.json({ error: "Unknown folder." }, { status: 400 });
    }
  }

  await db.transaction().execute(async (trx) => {
    await trx
      .deleteFrom("bookmarkFolderItem")
      .where("userId", "=", session.user.id)
      .where("postId", "=", postId)
      .execute();
    if (folderIds.length > 0) {
      await trx
        .insertInto("bookmarkFolderItem")
        .values(folderIds.map((folderId) => ({ folderId, postId, userId: session.user.id })))
        .execute();
    }
  });

  return NextResponse.json({ folderIds });
}
