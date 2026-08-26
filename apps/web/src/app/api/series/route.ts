import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { MAX_SERIES_PER_WRITER, MAX_SERIES_TITLE_LENGTH } from "@/server/series";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// Create a new series for the caller — the editor's "New series" flow.
// Writer-gated the same way as draft/publish (fresh verifiedCategory read).
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.writerItem, session.user.id);
  if (limited) return limited;

  const profile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (!profile?.verifiedCategory) {
    return NextResponse.json({ error: "Only verified writers can create series." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const rawTitle = body && typeof body === "object" ? (body as Record<string, unknown>).title : "";
  const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
  if (!title || title.length > MAX_SERIES_TITLE_LENGTH) {
    return NextResponse.json(
      { error: `Give the series a title (up to ${MAX_SERIES_TITLE_LENGTH} characters).` },
      { status: 400 },
    );
  }

  const existing = await db
    .selectFrom("series")
    .select(db.fn.countAll<string>().as("count"))
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (Number(existing?.count ?? 0) >= MAX_SERIES_PER_WRITER) {
    return NextResponse.json(
      { error: `You can have up to ${MAX_SERIES_PER_WRITER} series.` },
      { status: 400 },
    );
  }

  const series = await db
    .insertInto("series")
    .values({ id: uuidv7(), userId: session.user.id, title })
    .returning(["id", "title"])
    .executeTakeFirstOrThrow();

  return NextResponse.json({ series });
}
