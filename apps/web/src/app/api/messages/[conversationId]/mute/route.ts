import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { setConversationMuted } from "@/server/messages";

// 07.04's Mute notifications. The update is anchored to the caller's own
// participant row, so this can only ever mute a thread the caller is in —
// and only for them.
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]/mute">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.profileUpdate, session.user.id);
  if (limited) return limited;

  const { conversationId } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (typeof body?.muted !== "boolean") {
    return NextResponse.json({ error: "Send { muted: true | false }." }, { status: 400 });
  }

  const ok = await setConversationMuted(conversationId, session.user.id, body.muted);
  if (!ok) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }
  return NextResponse.json({ muted: body.muted });
}
