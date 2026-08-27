import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { db } from "@/server/db/client";
import {
  isSeriesVisibility,
  MAX_SERIES_DESCRIPTION_LENGTH,
  MAX_SERIES_TITLE_LENGTH,
} from "@/server/series";

const UUID_RE = /^[0-9a-f-]{36}$/i;

// Edit one of the caller's own series (06.17). Every field is optional so
// a screen can send only what it changed; `visibility` flipping to private
// hides the SERIES, never the articles in it — those keep whatever
// published state they already had.
export async function PATCH(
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
  const patch: {
    title?: string;
    description?: string | null;
    visibility?: "public" | "private";
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (body?.title !== undefined) {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title || title.length > MAX_SERIES_TITLE_LENGTH) {
      return NextResponse.json(
        { error: `Give the series a title (up to ${MAX_SERIES_TITLE_LENGTH} characters).` },
        { status: 400 },
      );
    }
    patch.title = title;
  }

  if (body?.description !== undefined) {
    const description =
      typeof body.description === "string"
        ? body.description.trim().slice(0, MAX_SERIES_DESCRIPTION_LENGTH)
        : "";
    patch.description = description || null;
  }

  if (body?.visibility !== undefined) {
    if (!isSeriesVisibility(body.visibility)) {
      return NextResponse.json({ error: "Choose a visibility for the series." }, { status: 400 });
    }
    patch.visibility = body.visibility;
  }

  const updated = await db
    .updateTable("series")
    .set(patch)
    .where("id", "=", id)
    .where("userId", "=", session.user.id)
    .returning(["id", "title", "description", "visibility"])
    .executeTakeFirst();

  if (!updated) {
    return NextResponse.json({ error: "Series not found" }, { status: 404 });
  }
  return NextResponse.json({ series: updated });
}

// Delete one of the caller's own series. The articles themselves are
// untouched — they just leave the series (seriesId nulled in the same
// transaction), exactly like removing videos from a deleted playlist.
export async function DELETE(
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

  const deleted = await db.transaction().execute(async (trx) => {
    const row = await trx
      .deleteFrom("series")
      .where("id", "=", id)
      .where("userId", "=", session.user.id)
      .returning("id")
      .executeTakeFirst();
    if (!row) return false;
    await trx.updateTable("post").set({ seriesId: null }).where("seriesId", "=", id).execute();
    return true;
  });

  if (!deleted) {
    return NextResponse.json({ error: "Series not found" }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
