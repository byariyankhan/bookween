import { db } from "@/server/db/client";

// Who can earn, and what they should see first.
//
// The whole eligibility question is now one column. The Partner Program
// asked three (followers, qualified views, a staff-approved application);
// the new model asks whether staff verified this person as a publisher,
// which they already answered during verification.

export type MonetizationAccess = {
  // A staff-approved verification category. The only gate.
  isVerifiedPublisher: boolean;
  // Has the one-time introduction been shown? Drives whether Monetization
  // opens the intro or goes straight to the dashboard.
  hasSeenIntro: boolean;
  // null = "No Membership" — the card does not render on their profile.
  membershipPriceUsdCents: number | null;
};

export async function getMonetizationAccess(userId: string): Promise<MonetizationAccess> {
  const profile = await db
    .selectFrom("profile")
    .select([
      "verifiedCategory",
      "monetizationIntroSeenAt",
      "membershipPriceUsdCents",
    ])
    .where("userId", "=", userId)
    .executeTakeFirst();

  return {
    isVerifiedPublisher: Boolean(profile?.verifiedCategory),
    hasSeenIntro: profile?.monetizationIntroSeenAt != null,
    membershipPriceUsdCents: profile?.membershipPriceUsdCents ?? null,
  };
}

// Idempotent: the intro is shown once, and a second call from a double-tap
// or a re-render must not move the timestamp.
export async function markIntroSeen(userId: string): Promise<void> {
  await db
    .updateTable("profile")
    .set({ monetizationIntroSeenAt: new Date() })
    .where("userId", "=", userId)
    .where("monetizationIntroSeenAt", "is", null)
    .execute();
}
