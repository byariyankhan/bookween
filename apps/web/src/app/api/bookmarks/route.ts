import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.reaction, session.user.id);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const postId = body && typeof body === "object" ? (body as Record<string, unknown>).postId : null;
  if (typeof postId !== "string") {
    return NextResponse.json({ error: "Missing postId" }, { status: 400 });
  }

  const post = await db.selectFrom("post").select("id").where("id", "=", postId).executeTakeFirst();
  if (!post) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  await db
    .insertInto("bookmark")
    .values({ userId: session.user.id, postId })
    .onConflict((oc) => oc.columns(["userId", "postId"]).doNothing())
    .execute();

  return NextResponse.json({ bookmarked: true });
}
