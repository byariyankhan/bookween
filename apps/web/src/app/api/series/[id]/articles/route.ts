import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { db } from "@/server/db/client";
import { MAX_ARTICLES_PER_SERIES } from "@/server/series";

const UUID_RE = /^[0-9a-f-]{36}$/i;

// 06.18 Manage Series Articles — the whole membership AND reading order
// of a series in one call: `postIds` is the series, in order.
//
// Replace-semantics, deliberately: what is not in the list leaves the
// series. That is what "Save order" has to mean when the same screen can
// also remove and add — sending three separate verbs for one visible
// action is how a half-applied change happens.
//
// Leaving a series never touches the article: seriesPosition is cleared
// and seriesId nulled, and nothing else on the post moves. The frame says
// so in its own words ("Removing an article from a series does not delete
// the article") and this is where that has to be true.
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.writerItem, session.user.id);
  if (limited) return limited;

  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Series not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const raw = body?.postIds;
  if (!Array.isArray(raw) || raw.some((value) => typeof value !== "string")) {
    return NextResponse.json({ error: "Send the articles in reading order." }, { status: 400 });
  }
  const postIds = Array.from(new Set(raw as string[]));
  if (postIds.some((value) => !UUID_RE.test(value))) {
    return NextResponse.json({ error: "Send the articles in reading order." }, { status: 400 });
  }
  if (postIds.length > MAX_ARTICLES_PER_SERIES) {
    return NextResponse.json(
      { error: `A series can hold up to ${MAX_ARTICLES_PER_SERIES} articles.` },
      { status: 400 },
    );
  }

  const result = await db.transaction().execute(async (trx) => {
    const series = await trx
      .selectFrom("series")
      .select("id")
      .where("id", "=", id)
      .where("userId", "=", session.user.id)
      .executeTakeFirst();
    if (!series) return "not-found" as const;

    // Every id has to be one of the caller's OWN posts. Without this a
    // writer could file someone else's article into their series and
    // present it as part of their own body of work.
    if (postIds.length > 0) {
      const owned = await trx
        .selectFrom("post")
        .select("id")
        .where("id", "in", postIds)
        .where("authorId", "=", session.user.id)
        .execute();
      if (owned.length !== postIds.length) return "not-yours" as const;
    }

    // Clear the series first, then re-file in order — one pass, and an
    // article that moved out in this same save is already gone by the
    // time positions are written.
    await trx
      .updateTable("post")
      .set({ seriesId: null, seriesPosition: null })
      .where("seriesId", "=", id)
      .execute();

    for (const [index, postId] of postIds.entries()) {
      await trx
        .updateTable("post")
        .set({ seriesId: id, seriesPosition: index + 1 })
        .where("id", "=", postId)
        .where("authorId", "=", session.user.id)
        .execute();
    }

    await trx
      .updateTable("series")
      .set({ updatedAt: new Date() })
      .where("id", "=", id)
      .execute();

    return "ok" as const;
  });

  if (result === "not-found") {
    return NextResponse.json({ error: "Series not found" }, { status: 404 });
  }
  if (result === "not-yours") {
    return NextResponse.json(
      { error: "A series can only hold your own articles." },
      { status: 403 },
    );
  }
  return NextResponse.json({ count: postIds.length });
}
