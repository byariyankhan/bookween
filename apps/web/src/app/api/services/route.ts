import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import {
  MAX_SERVICE_TITLE_LENGTH,
  MAX_WRITER_SERVICES,
  normalizeServiceUrl,
} from "@/lib/writer-services";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// Create one service/book/portfolio card on the caller's own writer
// profile. Writer-gated the same way as draft/publish: verifiedCategory
// re-read fresh from the DB per request, never trusted from the client.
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
    return NextResponse.json(
      { error: "Only verified writers can add items to their profile." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const rawUrl = typeof record.url === "string" ? record.url : "";
  const coverImageUrl =
    typeof record.coverImageUrl === "string" && record.coverImageUrl.trim()
      ? record.coverImageUrl.trim()
      : null;

  if (!title || title.length > MAX_SERVICE_TITLE_LENGTH) {
    return NextResponse.json(
      { error: `Add a title (up to ${MAX_SERVICE_TITLE_LENGTH} characters).` },
      { status: 400 },
    );
  }
  const url = normalizeServiceUrl(rawUrl);
  if (!url) {
    return NextResponse.json(
      { error: "Add a valid link (https://...)." },
      { status: 400 },
    );
  }
  if (coverImageUrl && !/^https:\/\//.test(coverImageUrl)) {
    return NextResponse.json({ error: "Invalid cover image." }, { status: 400 });
  }

  const existing = await db
    .selectFrom("writerService")
    .select(db.fn.countAll<string>().as("count"))
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (Number(existing?.count ?? 0) >= MAX_WRITER_SERVICES) {
    return NextResponse.json(
      { error: `You can list up to ${MAX_WRITER_SERVICES} items.` },
      { status: 400 },
    );
  }

  const item = await db
    .insertInto("writerService")
    .values({ id: uuidv7(), userId: session.user.id, title, url, coverImageUrl })
    .returning(["id", "title", "url", "coverImageUrl"])
    .executeTakeFirstOrThrow();

  return NextResponse.json({ item });
}
