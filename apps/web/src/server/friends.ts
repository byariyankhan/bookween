import { isOnline } from "@/lib/presence";
import { getInitials } from "@/lib/user-display";
import { db } from "@/server/db/client";

export type FriendStatus = "none" | "pending-sent" | "pending-received" | "friends";

export type FriendListItem = {
  id: string;
  name: string;
  initials: string;
  image: string | null;
  profileHref: string | null;
  isOnline: boolean;
};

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

// The `friendRequest` row's two sides (requester/addressee) point at
// different columns depending on who sent the original request, so getting
// "the other person"'s real profile data needs two joins (one per
// direction) merged in application code — unlike getFriendStatus above,
// which only needs the row's status and never has to know which side is
// "the other person".
export async function getFriends(userId: string): Promise<FriendListItem[]> {
  const [asRequester, asAddressee] = await Promise.all([
    db
      .selectFrom("friendRequest")
      .innerJoin("user", "user.id", "friendRequest.addresseeId")
      .leftJoin("profile", "profile.userId", "user.id")
      .select(["user.id", "user.name", "user.image", "user.lastSeenAt", "profile.code", "friendRequest.respondedAt"])
      .where("friendRequest.requesterId", "=", userId)
      .where("friendRequest.status", "=", "accepted")
      .execute(),
    db
      .selectFrom("friendRequest")
      .innerJoin("user", "user.id", "friendRequest.requesterId")
      .leftJoin("profile", "profile.userId", "user.id")
      .select(["user.id", "user.name", "user.image", "user.lastSeenAt", "profile.code", "friendRequest.respondedAt"])
      .where("friendRequest.addresseeId", "=", userId)
      .where("friendRequest.status", "=", "accepted")
      .execute(),
  ]);

  return [...asRequester, ...asAddressee]
    .sort((a, b) => new Date(b.respondedAt ?? 0).getTime() - new Date(a.respondedAt ?? 0).getTime())
    .map((row) => ({
      id: row.id,
      name: row.name,
      initials: getInitials(row.name),
      image: row.image,
      profileHref: row.code ? `/id/${row.code}` : null,
      isOnline: isOnline(row.lastSeenAt),
    }));
}
