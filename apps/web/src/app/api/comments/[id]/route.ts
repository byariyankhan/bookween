import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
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

  // Replies aren't a recursive structure (see 0009_comments.ts) — deleting a
  // top-level comment just needs one extra delete for anything pointing at
  // it, not a recursive walk.
  await db.deleteFrom("comment").where("parentId", "=", id).execute();
  await db.deleteFrom("comment").where("id", "=", id).execute();

  return NextResponse.json({ ok: true });
}
