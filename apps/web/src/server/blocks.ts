import { db } from "@/server/db/client";

// True if either user has blocked the other. Blocking is directional in
// storage but symmetric in effect for the interactions that check it
// (messaging, follow, friend) — if A blocked B, B also can't reach A.
export async function isBlockedEitherWay(userA: string, userB: string): Promise<boolean> {
  const row = await db
    .selectFrom("userBlock")
    .select("blockerId")
    .where((eb) =>
      eb.or([
        eb.and([eb("blockerId", "=", userA), eb("blockedId", "=", userB)]),
        eb.and([eb("blockerId", "=", userB), eb("blockedId", "=", userA)]),
      ]),
    )
    .executeTakeFirst();
  return Boolean(row);
}

// Whether the viewer has blocked this specific target (directional — used
// to show Block vs Unblock).
export async function hasBlocked(blockerId: string, blockedId: string): Promise<boolean> {
  const row = await db
    .selectFrom("userBlock")
    .select("blockerId")
    .where("blockerId", "=", blockerId)
    .where("blockedId", "=", blockedId)
    .executeTakeFirst();
  return Boolean(row);
}
