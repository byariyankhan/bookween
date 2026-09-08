import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getConversationKey } from "@/server/message-keys";

// The other participant's public key, so this browser can derive the shared
// key for the conversation and encrypt to them.
//
// Not a directory lookup: the answer is scoped to a conversation the caller
// is already in, so it cannot be used to enumerate who holds a key or to
// harvest points for people the caller has never spoken to.
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]/key">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { conversationId } = await params;
  const other = await getConversationKey(conversationId, session.user.id);
  if (!other) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });

  // publicKeyJwk null is a real answer, not a miss: they are in the
  // conversation but have not opened Bookween since encryption existed, so
  // there is nothing to encrypt to yet.
  return NextResponse.json({ userId: other.userId, publicKeyJwk: other.publicKeyJwk });
}
