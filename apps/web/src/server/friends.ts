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
  badgeSlug: string | null;
  isOnline: boolean;
};

export type PendingFriendRequest = {
  requesterId: string;
  name: string;
  initials: string;
  image: string | null;
  profileHref: string | null;
  // Real, computed mutual friends (accepted friendships both sides share) —
  // an honest count plus up to two of their avatars for the overlap strip,
  // never a fabricated number.
  mutualCount: number;
  mutualPreviews: { id: string; name: string; image: string | null }[];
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
      .select(["user.id", "user.name", "user.image", "user.lastSeenAt", "profile.code", "profile.verifiedCategory as badgeSlug", "friendRequest.respondedAt"])
      .where("friendRequest.requesterId", "=", userId)
      .where("friendRequest.status", "=", "accepted")
      .execute(),
    db
      .selectFrom("friendRequest")
      .innerJoin("user", "user.id", "friendRequest.requesterId")
      .leftJoin("profile", "profile.userId", "user.id")
      .select(["user.id", "user.name", "user.image", "user.lastSeenAt", "profile.code", "profile.verifiedCategory as badgeSlug", "friendRequest.respondedAt"])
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
      badgeSlug: row.badgeSlug,
      isOnline: isOnline(row.lastSeenAt),
    }));
}

// Someone's accepted-friend ids regardless of which side of the row they
// sit on — used below to intersect two people's friend sets for the real
// mutual-friends count on a pending request card.
export async function getFriendIdSets(userIds: string[]): Promise<Map<string, Set<string>>> {
  const sets = new Map<string, Set<string>>(userIds.map((id) => [id, new Set<string>()]));
  if (userIds.length === 0) return sets;

  const rows = await db
    .selectFrom("friendRequest")
    .select(["requesterId", "addresseeId"])
    .where("status", "=", "accepted")
    .where((eb) =>
      eb.or([eb("requesterId", "in", userIds), eb("addresseeId", "in", userIds)]),
    )
    .execute();

  for (const row of rows) {
    sets.get(row.requesterId)?.add(row.addresseeId);
    sets.get(row.addresseeId)?.add(row.requesterId);
  }
  return sets;
}

export async function getPendingFriendRequests(userId: string): Promise<PendingFriendRequest[]> {
  const requests = await db
    .selectFrom("friendRequest")
    .innerJoin("user", "user.id", "friendRequest.requesterId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select(["user.id", "user.name", "user.image", "profile.code", "friendRequest.createdAt"])
    .where("friendRequest.addresseeId", "=", userId)
    .where("friendRequest.status", "=", "pending")
    .orderBy("friendRequest.createdAt", "desc")
    .execute();

  if (requests.length === 0) return [];

  const mutuals = await getMutualFriendPreviews(userId, requests.map((r) => r.id));

  return requests.map((request) => {
    const mutual = mutuals.get(request.id) ?? { count: 0, previews: [] };
    return {
      requesterId: request.id,
      name: request.name,
      initials: getInitials(request.name),
      image: request.image,
      profileHref: request.code ? `/id/${request.code}` : null,
      mutualCount: mutual.count,
      mutualPreviews: mutual.previews,
    };
  });
}

export type MutualFriendPreview = { id: string; name: string; image: string | null };

// "N mutual friends" plus up to two of their avatars, for every `otherId`
// at once: one friend-set query, one user fetch for the previews. The
// friends page and the friend-request notification both show this and
// both used to compute it separately — same numbers now by construction.
export async function getMutualFriendPreviews(
  viewerId: string,
  otherIds: string[],
): Promise<Map<string, { count: number; previews: MutualFriendPreview[] }>> {
  const result = new Map<string, { count: number; previews: MutualFriendPreview[] }>();
  if (otherIds.length === 0) return result;

  const friendSets = await getFriendIdSets([viewerId, ...otherIds]);
  const mine = friendSets.get(viewerId) ?? new Set<string>();

  const sharedByOther = new Map<string, string[]>();
  const previewIds = new Set<string>();
  for (const otherId of otherIds) {
    const theirs = friendSets.get(otherId) ?? new Set<string>();
    const shared = [...theirs].filter((id) => mine.has(id));
    sharedByOther.set(otherId, shared);
    for (const id of shared.slice(0, 2)) previewIds.add(id);
  }

  const previewUsers =
    previewIds.size > 0
      ? await db
          .selectFrom("user")
          .select(["id", "name", "image"])
          .where("id", "in", [...previewIds])
          .execute()
      : [];
  const previewById = new Map(previewUsers.map((user) => [user.id, user]));

  for (const otherId of otherIds) {
    const shared = sharedByOther.get(otherId) ?? [];
    result.set(otherId, {
      count: shared.length,
      previews: shared
        .slice(0, 2)
        .map((id) => previewById.get(id))
        .filter((user): user is MutualFriendPreview => Boolean(user)),
    });
  }
  return result;
}
