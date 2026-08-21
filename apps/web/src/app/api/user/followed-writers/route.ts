import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getFollowedWritersWithStatus } from "@/server/followed-writers";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const writers = await getFollowedWritersWithStatus(session.user.id);
  return NextResponse.json({ writers });
}
