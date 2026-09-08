import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { isConversationParticipant } from "@/server/messages";
import { publishConversationEvent } from "@/server/message-events";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// "They are typing…" — published to the other participant and stored
// nowhere. There is no column for it and there should not be: a typing
// signal is true for about three seconds and keeping a record of when
// someone was composing is a log of hesitation nobody asked us to keep.
//
// The client sends this at most once every few seconds while the composer
// has focus and text in it, so the rate limit is a backstop against a
// script, not something a real person can reach.
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]/typing">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session.user.id);
  if (limited) return limited;

  const { conversationId } = await params;
  if (!(await isConversationParticipant(conversationId, session.user.id))) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  await publishConversationEvent(conversationId, { type: "typing", userId: session.user.id });
  return NextResponse.json({ ok: true });
}
