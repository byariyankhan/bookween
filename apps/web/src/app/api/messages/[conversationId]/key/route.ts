import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getConversationDeviceKeys } from "@/server/message-keys";

// Every device that may read the next message in this conversation.
//
// Two sets, and the second is easy to forget: the other participant's devices,
// AND this reader's own other devices. Without the second, a message written on
// a laptop is unreadable on the same person's phone — which is the failure
// per-device keys exist to remove, reappearing one layer up.
//
// The asking device is excluded from its own set. It needs no envelope: ECDH is
// symmetric, so it can open any envelope it wrapped.
//
// Not a directory lookup. The answer is scoped to a conversation the caller is
// already in, so it cannot enumerate who holds a key or harvest points for
// people the caller has never spoken to.
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]/key">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { conversationId } = await params;
  const deviceId = new URL(request.url).searchParams.get("deviceId");

  const keys = await getConversationDeviceKeys(conversationId, session.user.id, deviceId);
  if (!keys) {
    return NextResponse.json({ error: "Conversation not found", code: "CONVERSATION_NOT_FOUND" }, { status: 404 });
  }

  // An empty `peer.devices` is a real answer, not a miss: they are in the
  // conversation but have not opened Bookween on any device since encryption
  // existed, so there is nothing to encrypt to yet. The client keeps asking.
  return NextResponse.json({
    userId: keys.peer.userId,
    peerDevices: keys.peer.devices,
    ownOtherDevices: keys.ownOtherDevices,
  });
}
