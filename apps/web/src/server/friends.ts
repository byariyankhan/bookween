import { db } from "@/server/db/client";

export type FriendStatus = "none" | "pending-sent" | "pending-received" | "friends";

// Shared by the profile page (server-computed initial button state) and the
// friend-request API routes (authorizing every mutation against the real
// current relationship, never trusting a client-sent status).
export async function getFriendStatus(
  viewerId: string | null | undefined,
  targetId: string,
): Promise<FriendStatus> {
  if (!viewerId || viewerId === targetId) return "none";

  const row = await db
    .selectFrom("friendRequest")
    .select(["requesterId", "status"])
    .where((eb) =>
      eb.or([
        eb.and([eb("requesterId", "=", viewerId), eb("addresseeId", "=", targetId)]),
        eb.and([eb("requesterId", "=", targetId), eb("addresseeId", "=", viewerId)]),
      ]),
    )
    .executeTakeFirst();

  if (!row) return "none";
  if (row.status === "accepted") return "friends";
  return row.requesterId === viewerId ? "pending-sent" : "pending-received";
}
