import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getFriends, getPendingFriendRequests } from "@/server/friends";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// The reader's own friends, and the requests waiting on them.
//
// Both halves already existed as server functions and had no HTTP route at
// all: `/friends` is a server component that calls them directly, and
// `POST /api/friends/[userId]` could change a friendship that no client
// could read. So a native client could send a request and then had no way to
// know it had one waiting — the accept lived only inside a notification row.
//
// Two lists in one response because the screen draws both and asking twice
// would be two round trips for one screen. Session-gated and nothing else:
// these are the caller's own relationships, never a directory.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session.user.id);
  if (limited) return limited;

  const [friends, incoming] = await Promise.all([
    getFriends(session.user.id),
    getPendingFriendRequests(session.user.id),
  ]);

  return NextResponse.json({ friends, incoming });
}
