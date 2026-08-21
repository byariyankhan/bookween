import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { markConversationRead } from "@/server/messages";

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]/read">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { conversationId } = await params;
  await markConversationRead(conversationId, session.user.id);
  return NextResponse.json({ ok: true });
}
