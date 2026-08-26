import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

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

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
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
