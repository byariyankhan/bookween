import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// The reader's explicit feed controls (plan §05):
//   { postId, state: "hidden" }  — "Not interested": never on their home again.
//   { postId, state: "restore" } — "Show this again": overrides read-rest.
// One row per (reader, post); setting one state replaces the other.
// DELETE clears whichever is set (the undo for both).
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { postId?: unknown; state?: unknown };
  const postId = typeof body.postId === "string" ? body.postId : "";
  const state = body.state === "hidden" || body.state === "restore" ? body.state : null;
  if (!postId || !state) {
    return NextResponse.json({ error: "postId and state ('hidden' | 'restore') are required" }, { status: 400 });
  }

  const post = await db
    .selectFrom("post")
    .select("id")
    .where("id", "=", postId)
    .where("publishedAt", "is not", null)
    .executeTakeFirst();
  if (!post) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  await db
    .insertInto("feedPreference")
    .values({ userId: session.user.id, postId, state })
    .onConflict((oc) => oc.columns(["userId", "postId"]).doUpdateSet({ state, createdAt: new Date() }))
    .execute();

  return NextResponse.json({ ok: true, state });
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

  await db
    .deleteFrom("feedPreference")
    .where("userId", "=", session.user.id)
    .where("postId", "=", postId)
    .execute();

  return NextResponse.json({ ok: true, state: null });
}
