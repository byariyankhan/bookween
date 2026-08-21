import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

export async function DELETE(
  request: Request,
  { params }: RouteContext<"/api/bookmarks/[postId]">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { postId } = await params;

  await db
    .deleteFrom("bookmark")
    .where("userId", "=", session.user.id)
    .where("postId", "=", postId)
    .execute();

  return NextResponse.json({ bookmarked: false });
}
