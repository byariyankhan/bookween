import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getConversationsForUser } from "@/server/messages";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const conversations = await getConversationsForUser(
    session.user.id,
    params.get("deviceId"),
    // See the thread route: the name a browser moved off `legacy` used to have.
    params.get("formerDeviceId"),
  );
  return NextResponse.json({ conversations });
}
