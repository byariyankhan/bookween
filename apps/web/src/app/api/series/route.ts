import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { db } from "@/server/db/client";
import {
  isSeriesVisibility,
  MAX_SERIES_DESCRIPTION_LENGTH,
  MAX_SERIES_PER_WRITER,
  MAX_SERIES_TITLE_LENGTH,
} from "@/server/series";
import { RATE_LIMITS } from "@/server/rate-limit";
import { requireWriterSession } from "@/server/writer-gate";

// Create a new series for the caller — the editor's inline "New series"
// flow and 06.16's Create Series screen both land here. Writer-gated the
// same way as draft/publish (server/writer-gate.ts).
//
// `description` and `visibility` are optional so the editor's inline
// create, which only ever sends a title, keeps working unchanged.
export async function POST(request: Request) {
  const gate = await requireWriterSession(
    request,
    RATE_LIMITS.writerItem,
    "Only verified writers can create series.",
  );
  if (!gate.ok) return gate.response;
  const { session } = gate;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const rawTitle = body?.title;
  const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
  if (!title || title.length > MAX_SERIES_TITLE_LENGTH) {
    return NextResponse.json(
      { error: `Give the series a title (up to ${MAX_SERIES_TITLE_LENGTH} characters).` },
      { status: 400 },
    );
  }

  const rawDescription = body?.description;
  const description =
    typeof rawDescription === "string" ? rawDescription.trim().slice(0, MAX_SERIES_DESCRIPTION_LENGTH) : "";

  const rawVisibility = body?.visibility;
  if (rawVisibility !== undefined && !isSeriesVisibility(rawVisibility)) {
    return NextResponse.json({ error: "Choose a visibility for the series." }, { status: 400 });
  }
  const visibility = isSeriesVisibility(rawVisibility) ? rawVisibility : "public";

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
    .values({
      id: uuidv7(),
      userId: session.user.id,
      title,
      description: description || null,
      visibility,
    })
    .returning(["id", "title"])
    .executeTakeFirstOrThrow();

  return NextResponse.json({ series });
}
