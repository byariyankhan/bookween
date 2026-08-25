import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { deleteCommentRows } from "@/server/content-removal";
import { db } from "@/server/db/client";

export async function PUT(request: Request, { params }: RouteContext<"/api/comments/[id]">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  const comment = await db
    .selectFrom("comment")
    .select("authorId")
    .where("id", "=", id)
    .executeTakeFirst();

  if (!comment || comment.authorId !== session.user.id) {
    return NextResponse.json({ error: "Comment not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const text = body && typeof body === "object" ? (body as Record<string, unknown>).body : null;
  if (typeof text !== "string" || text.trim() === "") {
    return NextResponse.json({ error: "Comment can't be empty" }, { status: 400 });
  }

  await db
    .updateTable("comment")
    .set({ body: text.trim().slice(0, 3000), updatedAt: new Date() })
    .where("id", "=", id)
    .execute();

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: RouteContext<"/api/comments/[id]">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  const comment = await db
    .selectFrom("comment")
    .select("authorId")
    .where("id", "=", id)
    .executeTakeFirst();

  if (!comment || comment.authorId !== session.user.id) {
    return NextResponse.json({ error: "Comment not found" }, { status: 404 });
  }

  // Shared cascade (server/content-removal.ts, also used by the moderation
  // remove action): replies + every like on the comment or its replies —
  // this route used to leave commentLike orphans behind.
  await db.transaction().execute(async (trx) => {
    await deleteCommentRows(trx, id);
  });

  return NextResponse.json({ ok: true });
}
