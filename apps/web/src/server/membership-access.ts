import { sql } from "kysely";
import { db } from "@/server/db/client";
import { getPaymentProvider } from "@/server/payments";

// Who may see that a post is member-only, who may read it, and — from 08.01
// / 08.05 / 08.11 — what a reader can see and do about a membership they
// already hold.
//
// The Figma frames name the visibility distinction explicitly: the
// non-member feed calls the card "hidden in feed for non-member", the member
// feed calls it "member-visible label". So the badge is not a property of
// the post, it is a property of the pair (viewer, writer) — a non-member
// sees an ordinary card, and only someone who is already paying is told
// which articles their membership covers. Nothing is concealed by it: the
// article itself still locks on open, for everyone who is not a member.

// The writers this viewer may see member-only labels for, and read
// member-only posts from. Their own id is included: an author is always a
// member of their own work, and the alternative is a writer unable to see
// the post they just published.
//
// One query. Returns an empty set for a logged-out reader without touching
// the database.
// A membership grants reading in two states: active, and canceled-but-paid
// — a reader who cancelled keeps access until the period their money
// covered runs out (currentPeriodEnd, written by the billing webhooks).
// A canceled row with no period end (nothing was ever billed) grants
// nothing.
const GRANTS_ACCESS = sql<boolean>`(
  "membership"."status" = 'active'
  or ("membership"."status" = 'canceled' and "membership"."currentPeriodEnd" > now())
)`;

export async function memberOfWriterIds(viewerId: string | null): Promise<Set<string>> {
  if (!viewerId) return new Set();

  const rows = await db
    .selectFrom("membership")
    .select("writerId")
    .where("readerId", "=", viewerId)
    .where(GRANTS_ACCESS)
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
    .where(GRANTS_ACCESS)
    .executeTakeFirst();

  return Boolean(row);
}

// 08.01 My Memberships. The frame lists an ACTIVE row and a CANCELED one
// side by side ("Canceled · access until Sep 30"), which is the right shape:
// a membership you cancelled this morning still reads the writer's
// member-only work until the period you paid for runs out, and dropping it
// from the list the moment it is cancelled would look like the access went
// with it.
export type ReaderMembership = {
  id: string;
  writerId: string;
  writerName: string;
  writerImage: string | null;
  writerCode: string | null;
  writerBadgeSlug: string | null;
  priceUsdCents: number;
  status: "active" | "canceled";
  startedAt: Date | string;
  currentPeriodEnd: Date | string | null;
  canceledAt: Date | string | null;
  // Which provider bills it and its id there — 08.12 needs both to ask the
  // provider for an update-payment-method session. Null for a membership
  // no provider bills, which is what makes that row honest rather than
  // a button that cannot work.
  provider: string | null;
  providerRef: string | null;
};

const readerMembershipSelect = [
  "membership.id as id",
  "membership.writerId as writerId",
  "membership.priceUsdCents as priceUsdCents",
  "membership.status as status",
  "membership.startedAt as startedAt",
  "membership.currentPeriodEnd as currentPeriodEnd",
  "membership.canceledAt as canceledAt",
  "membership.provider as provider",
  "membership.providerRef as providerRef",
  "user.name as writerName",
  "user.image as writerImage",
  "profile.code as writerCode",
  "profile.verifiedCategory as writerBadgeSlug",
] as const;

export async function getMembershipsForReader(readerId: string): Promise<ReaderMembership[]> {
  return db
    .selectFrom("membership")
    .innerJoin("user", "user.id", "membership.writerId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select(readerMembershipSelect)
    // Active first, then the ones winding down — the list answers "who am I
    // supporting" before it answers "what did I stop".
    .orderBy("membership.status", "asc")
    .orderBy("membership.startedAt", "desc")
    .where("membership.readerId", "=", readerId)
    .execute();
}

// 08.05 Manage Membership, addressed the way the reader got there: by the
// writer's profile code, not by a membership id they have never seen.
export async function getMembershipForReaderByWriterCode(
  readerId: string,
  writerCode: string,
): Promise<ReaderMembership | undefined> {
  return db
    .selectFrom("membership")
    .innerJoin("user", "user.id", "membership.writerId")
    .innerJoin("profile", "profile.userId", "user.id")
    .select(readerMembershipSelect)
    .where("membership.readerId", "=", readerId)
    .where("profile.code", "=", writerCode)
    .executeTakeFirst();
}

// Cancelling stops future renewals. For a provider-billed membership that
// means telling the PROVIDER first — a local flag alone would keep the
// reader's card being charged for access we no longer show — and marking
// the row only once the provider accepted. Access is NOT revoked here:
// GRANTS_ACCESS keeps a canceled membership readable until
// `currentPeriodEnd`, the period the reader already paid for.
//
// Anchored to the caller's own reader id, and to a still-active row, so a
// second click cannot re-stamp `canceledAt` with a later date and quietly
// move the end of someone's access.
//
// Outcomes: "canceled" | "not_found" (not this reader's active row) |
// "provider_failed" (nothing changed locally; safe to retry).
export async function cancelMembership(
  readerId: string,
  membershipId: string,
): Promise<"canceled" | "not_found" | "provider_failed"> {
  const membership = await db
    .selectFrom("membership")
    .select(["id", "provider", "providerRef"])
    .where("id", "=", membershipId)
    .where("readerId", "=", readerId)
    .where("status", "=", "active")
    .executeTakeFirst();
  if (!membership) return "not_found";

  if (membership.providerRef) {
    const provider = getPaymentProvider();
    if (!provider || provider.name !== membership.provider) return "provider_failed";
    try {
      await provider.cancelSubscription(membership.providerRef);
    } catch (error) {
      console.error("provider cancel failed:", error);
      return "provider_failed";
    }
  }

  const result = await db
    .updateTable("membership")
    .set({ status: "canceled", canceledAt: new Date() })
    .where("id", "=", membershipId)
    .where("readerId", "=", readerId)
    .where("status", "=", "active")
    .executeTakeFirst();

  return Number(result.numUpdatedRows) > 0 ? "canceled" : "not_found";
}

// ---------------------------------------------------------------------------
// 08.02 Membership Checkout / 08.03 Membership Payment (625:2, 625:45).
// What those two screens show BEFORE the provider's own checkout opens:
// who is being supported, at what price, on what terms. Deliberately its
// own query rather than the profile page's — those screens need the offer
// even for a reader who has no membership row at all, which is every
// reader who is about to join.
// ---------------------------------------------------------------------------
export type MembershipOffer = {
  writerId: string;
  writerName: string;
  writerImage: string | null;
  writerCode: string;
  writerBadgeSlug: string | null;
  // Null when this writer has not opened memberships — the screens refuse
  // rather than invent a price.
  priceUsdCents: number | null;
  // A reader already supporting this writer is sent to Manage instead of
  // being offered a second subscription for the same thing.
  alreadyMember: boolean;
};

export async function getMembershipOffer(
  readerId: string,
  writerCode: string,
): Promise<MembershipOffer | undefined> {
  const writer = await db
    .selectFrom("profile")
    .innerJoin("user", "user.id", "profile.userId")
    .select([
      "profile.userId as writerId",
      "profile.code as writerCode",
      "profile.membershipPriceUsdCents as priceUsdCents",
      "profile.verifiedCategory as writerBadgeSlug",
      "user.name as writerName",
      "user.image as writerImage",
    ])
    .where("profile.code", "=", writerCode)
    .executeTakeFirst();
  if (!writer) return undefined;

  const existing = await db
    .selectFrom("membership")
    .select("id")
    .where("readerId", "=", readerId)
    .where("writerId", "=", writer.writerId)
    .where(GRANTS_ACCESS)
    .executeTakeFirst();

  return { ...writer, alreadyMember: Boolean(existing) };
}

// ---------------------------------------------------------------------------
// 08.13 Billing History & Receipts (664:86). Reads OUR OWN record of each
// charge (0070) rather than calling the provider on every page load: a
// reader's billing history has to render when the provider is slow, and
// every field here arrived in a webhook we already accept.
// ---------------------------------------------------------------------------
export type MembershipPaymentRow = {
  id: string;
  amountUsdCents: number;
  paidAt: Date | string;
  invoiceNumber: string | null;
  providerTransactionId: string;
};

export async function getMembershipPayments(
  readerId: string,
  writerId: string,
): Promise<MembershipPaymentRow[]> {
  return db
    .selectFrom("membershipPayment")
    .select([
      "id",
      "amountUsdCents",
      "paidAt",
      "invoiceNumber",
      "providerTransactionId",
    ])
    .where("readerId", "=", readerId)
    .where("writerId", "=", writerId)
    .orderBy("paidAt", "desc")
    .execute();
}
