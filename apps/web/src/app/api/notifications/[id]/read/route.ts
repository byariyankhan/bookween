import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/notifications/[id]/read">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  await db
    .updateTable("notification")
    .set({ isRead: true })
    .where("id", "=", id)
    .where("recipientId", "=", session.user.id)
    .execute();

  return NextResponse.json({ ok: true });
}
