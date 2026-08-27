import { db } from "@/server/db/client";

// Who may see that a post is member-only, and who may read it.
//
// The Figma frames name this distinction explicitly: the non-member feed
// calls the card "hidden in feed for non-member", the member feed calls it
// "member-visible label". So the badge is not a property of the post, it is
// a property of the pair (viewer, writer) — a non-member sees an ordinary
// card, and only someone who is already paying is told which articles their
// membership covers. Nothing is concealed by it: the article itself still
// locks on open, for everyone who is not a member.

// The writers this viewer may see member-only labels for, and read
// member-only posts from. Their own id is included: an author is always a
// member of their own work, and the alternative is a writer unable to see
// the post they just published.
//
// One query. Returns an empty set for a logged-out reader without touching
// the database.
export async function memberOfWriterIds(viewerId: string | null): Promise<Set<string>> {
  if (!viewerId) return new Set();

  const rows = await db
    .selectFrom("membership")
    .select("writerId")
    .where("readerId", "=", viewerId)
    .where("status", "=", "active")
    .execute();

  return new Set([viewerId, ...rows.map((row) => row.writerId)]);
}

// The single-writer form, for the article page, which already knows whose
// post it is and has no use for the whole set.
export async function isMemberOfWriter(
  viewerId: string | null,
  writerId: string,
): Promise<boolean> {
  if (!viewerId) return false;
  if (viewerId === writerId) return true;

  const row = await db
    .selectFrom("membership")
    .select("id")
    .where("readerId", "=", viewerId)
    .where("writerId", "=", writerId)
    .where("status", "=", "active")
    .executeTakeFirst();

  return Boolean(row);
}

// The memberships a reader is paying for — the "My Memberships / Writers
// you support" screen (Figma 04.01). Active only: a canceled membership is
// history, and the list answers "who am I supporting", present tense.
//
// Nobody can buy one yet (there is no checkout), so this is empty for every
// account today. It reads the real table rather than standing in for it, so
// the day a purchase lands the page is already right.
export type ReaderMembership = {
  writerId: string;
  writerName: string;
  writerImage: string | null;
  writerCode: string | null;
  priceUsdCents: number;
  startedAt: Date | string;
  currentPeriodEnd: Date | string | null;
};

export async function getMembershipsForReader(readerId: string): Promise<ReaderMembership[]> {
  const rows = await db
    .selectFrom("membership")
    .innerJoin("user", "user.id", "membership.writerId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select([
      "membership.writerId",
      "membership.priceUsdCents",
      "membership.startedAt",
      "membership.currentPeriodEnd",
      "user.name as writerName",
      "user.image as writerImage",
      "profile.code as writerCode",
    ])
    .where("membership.readerId", "=", readerId)
    .where("membership.status", "=", "active")
    .orderBy("membership.startedAt", "desc")
    .execute();

  return rows;
}
