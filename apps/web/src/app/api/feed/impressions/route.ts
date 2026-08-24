import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

const MAX_BATCH = 30;

// Batched "these cards were actually on this reader's screen" reports
// (IntersectionObserver-fed, ≥1s visible before the client counts one).
// Hardened per plan §05 — auth required, batch capped, server timestamps,
// upsert-atomic — but worth stating plainly: an impression only ever
// SUPPRESSES content for the reporting reader (fade + rest). It carries
// zero global reach weight, so spamming this endpoint damages nobody's
// feed but your own.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { postIds?: unknown };
  const postIds = Array.isArray(body.postIds)
    ? [...new Set(body.postIds.filter((id): id is string => typeof id === "string"))].slice(0, MAX_BATCH)
    : [];
  if (postIds.length === 0) {
    return NextResponse.json({ ok: true, recorded: 0 });
  }

  // Only real published posts — anything else in the batch is dropped.
  const real = await db
    .selectFrom("post")
    .select("id")
    .where("id", "in", postIds)
    .where("publishedAt", "is not", null)
    .execute();
  if (real.length === 0) {
    return NextResponse.json({ ok: true, recorded: 0 });
  }

  await db
    .insertInto("postImpression")
    .values(real.map((row) => ({ userId: session.user.id, postId: row.id })))
    .onConflict((oc) =>
      oc.columns(["userId", "postId"]).doUpdateSet((eb) => ({
        count: eb("postImpression.count", "+", 1),
        lastShownAt: new Date(),
      })),
    )
    .execute();

  return NextResponse.json({ ok: true, recorded: real.length });
}
