import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { respondToMessageRequest } from "@/server/messages";

// Accept or decline a message request — only the recipient participant
// whose side is still unaccepted can act, verified server-side in
// respondToMessageRequest.
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]/request">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { conversationId } = await params;
  const body = (await request.json()) as { action?: unknown };
  if (body.action !== "accept" && body.action !== "decline") {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const ok = await respondToMessageRequest(conversationId, session.user.id, body.action);
  if (!ok) {
    return NextResponse.json({ error: "No pending request here." }, { status: 404 });
  }

  return NextResponse.json({ status: body.action === "accept" ? "accepted" : "declined" });
}
