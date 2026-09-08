import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getConversationsForUser } from "@/server/messages";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const conversations = await getConversationsForUser(session.user.id, new URL(request.url).searchParams.get("deviceId"));
  return NextResponse.json({ conversations });
}
