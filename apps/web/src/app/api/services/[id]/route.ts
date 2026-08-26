import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// Remove one of the caller's own service/book/portfolio cards. The WHERE
// is anchored to the session user, so a guessed id can never touch
// another writer's item.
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
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  const deleted = await db
    .deleteFrom("writerService")
    .where("id", "=", id)
    .where("userId", "=", session.user.id)
    .returning("id")
    .executeTakeFirst();
  if (!deleted) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
