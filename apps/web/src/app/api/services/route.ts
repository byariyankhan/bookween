import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { db } from "@/server/db/client";
import {
  MAX_SERVICE_TITLE_LENGTH,
  MAX_WRITER_SERVICES,
  normalizeServiceUrl,
} from "@/lib/writer-services";
import { RATE_LIMITS } from "@/server/rate-limit";
import { requireWriterSession } from "@/server/writer-gate";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Create one service/book/portfolio card on the caller's own writer
// profile. Writer-gated the same way as draft/publish: verifiedCategory
// re-read fresh from the DB per request, never trusted from the client.
export async function POST(request: Request) {
  const gate = await requireWriterSession(
    request,
    RATE_LIMITS.writerItem,
    "Only verified writers can add items to their profile.",
  );
  if (!gate.ok) return gate.response;
  const { session } = gate;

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

  // The client may supply the id, because the cover image is uploaded before
  // this row exists and its storage key has to sit under this item's folder.
  // Only a well-formed uuid is accepted, and the insert still fails on a
  // duplicate, so a caller cannot claim an id that is already in use.
  const requestedId = typeof record.id === "string" ? record.id : "";
  const id = UUID.test(requestedId) ? requestedId : uuidv7();

  const item = await db
    .insertInto("writerService")
    .values({ id, userId: session.user.id, title, url, coverImageUrl })
    .returning(["id", "title", "url", "coverImageUrl"])
    .executeTakeFirstOrThrow();

  return NextResponse.json({ item });
}
