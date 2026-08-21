import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getMessagesForConversation, sendMessageToConversation } from "@/server/messages";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { conversationId } = await params;
  const messages = await getMessagesForConversation(conversationId, session.user.id);
  if (messages === null) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  return NextResponse.json({ messages });
}

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { conversationId } = await params;
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json({ error: "Message text is required" }, { status: 400 });
  }

  const message = await sendMessageToConversation(conversationId, session.user.id, text);
  if (message === null) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  return NextResponse.json({ message });
}
