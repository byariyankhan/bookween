import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getConversationPeerDevices } from "@/server/message-keys";

// Every device in every conversation this reader is in, in one call, so the
// conversation list can decrypt its own previews.
//
// One request rather than one per row: the list draws all of them at once, and
// asking separately would be a request per row on a screen that is supposed to
// be cheap. Still not a directory — it returns keys only for conversations the
// caller is already in.
//
// Both participants' devices, not just the counterpart's. The last message in a
// thread is as often the reader's own, and opening one's own message means
// deriving against the device that message's envelope was addressed to.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  return NextResponse.json({ conversations: await getConversationPeerDevices(session.user.id) });
}
