import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getPeerMessageKeys } from "@/server/message-keys";

// Every counterpart's public key in one call, so the conversation list can
// decrypt its own previews.
//
// One request rather than one per conversation: the list draws all of them
// at once, and asking separately would be a request per row on a screen
// that is supposed to be cheap. Still not a directory — it returns keys
// only for people the caller is already in a conversation with.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  return NextResponse.json({ peers: await getPeerMessageKeys(session.user.id) });
}
