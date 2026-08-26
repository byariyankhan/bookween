import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { findOrCreateConversation } from "@/server/messages";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.conversation, session.user.id);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const userId = typeof body?.userId === "string" ? body.userId : "";
  if (!userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }
  if (userId === session.user.id) {
    return NextResponse.json({ error: "Can't message yourself" }, { status: 400 });
  }

  const conversationId = await findOrCreateConversation(session.user.id, userId);
  if (conversationId === null) {
    return NextResponse.json({ error: "You can't message this user." }, { status: 400 });
  }
  return NextResponse.json({ conversationId });
}
