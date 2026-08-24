import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// Advances the read ladder for the calling reader on one article —
// "meaningful" (≥30s active dwell + ≥40% scroll, measured client-side)
// or "completed" (reached the end of the body). These are ranking-
// critical global signals (unlike impressions, which only affect the
// reporting user's own feed), so the server never takes the client's
// word alone:
//   - a postRead row must already exist (the open ping created it) and
//     the AUTHOR's own reads never count (same rule as qualified views);
//   - elapsed server time since the row's createdAt must plausibly cover
//     the claimed dwell (≥20s for meaningful — client claims 30s, the
//     slack absorbs clock skew, not fraud: shorter than that is a
//     provable lie);
//   - the ladder is monotonic and one-shot: each timestamp is set at most
//     once, and completed implies meaningful.
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/articles/[id]/read-progress">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { stage?: unknown };
  const stage = body.stage === "meaningful" || body.stage === "completed" ? body.stage : null;
  if (!stage) {
    return NextResponse.json({ error: "stage must be 'meaningful' or 'completed'" }, { status: 400 });
  }

  const post = await db
    .selectFrom("post")
    .select(["authorId"])
    .where("id", "=", id)
    .where("publishedAt", "is not", null)
    .executeTakeFirst();
  if (!post) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }
  if (post.authorId === session.user.id) {
    // Author reading their own article — recorded nowhere, same as
    // qualified views.
    return NextResponse.json({ ok: true, counted: false });
  }

  const read = await db
    .selectFrom("postRead")
    .select(["createdAt", "meaningfulAt", "completedAt"])
    .where("postId", "=", id)
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (!read) {
    // No open ping ever landed — a progress report with no open is not a
    // real read of anything.
    return NextResponse.json({ error: "No read to advance" }, { status: 409 });
  }

  const elapsedMs = Date.now() - new Date(read.createdAt).getTime();
  if (elapsedMs < 20_000) {
    return NextResponse.json({ ok: true, counted: false });
  }

  const now = new Date();
  const updates: { meaningfulAt?: Date; completedAt?: Date } = {};
  if (!read.meaningfulAt) updates.meaningfulAt = now;
  if (stage === "completed" && !read.completedAt) updates.completedAt = now;
  if (Object.keys(updates).length > 0) {
    await db
      .updateTable("postRead")
      .set(updates)
      .where("postId", "=", id)
      .where("userId", "=", session.user.id)
      .execute();
  }

  return NextResponse.json({ ok: true, counted: Object.keys(updates).length > 0 });
}
