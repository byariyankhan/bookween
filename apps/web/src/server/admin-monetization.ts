import { db } from "@/server/db/client";

// The staff side of the new model. What used to be here — an application
// queue that approved people into monetization — is gone; verification does
// that now. What staff actually do is: review withdrawal requests, run the
// monthly rewards, and correct mistakes with adjustments.

export type AdminWithdrawal = {
  id: string;
  userId: string;
  amountUsdCents: number;
  status: "requested" | "approved" | "paid" | "rejected" | "failed";
  requestedAt: Date;
  reviewedAt: Date | null;
  paidAt: Date | null;
  decisionReason: string | null;
  writerName: string;
  writerEmail: string;
  writerCode: string | null;
  payoutLabel: string | null;
  payoutKind: string | null;
  payoutLast4: string | null;
};

export async function listWithdrawals(status?: AdminWithdrawal["status"]): Promise<AdminWithdrawal[]> {
  let query = db
    .selectFrom("withdrawalRequest")
    .innerJoin("user", "user.id", "withdrawalRequest.userId")
    .leftJoin("profile", "profile.userId", "withdrawalRequest.userId")
    .leftJoin("payoutAccount", "payoutAccount.id", "withdrawalRequest.payoutAccountId")
    .select([
      "withdrawalRequest.id as id",
      "withdrawalRequest.userId as userId",
      "withdrawalRequest.amountUsdCents as amountUsdCents",
      "withdrawalRequest.status as status",
      "withdrawalRequest.requestedAt as requestedAt",
      "withdrawalRequest.reviewedAt as reviewedAt",
      "withdrawalRequest.paidAt as paidAt",
      "withdrawalRequest.decisionReason as decisionReason",
      "user.name as writerName",
      "user.email as writerEmail",
      "profile.code as writerCode",
      "payoutAccount.label as payoutLabel",
      "payoutAccount.kind as payoutKind",
      "payoutAccount.last4 as payoutLast4",
    ])
    .orderBy("withdrawalRequest.requestedAt", "asc");

  if (status) query = query.where("withdrawalRequest.status", "=", status);
  return query.execute();
}

export type RewardsCandidate = {
  userId: string;
  name: string;
  code: string | null;
  verifiedCategory: string | null;
  joinedRewardsAt: Date;
  publishedArticles: number;
  // Distinct signed-in readers who read this writer's work, ever. Shown as
  // context for a human decision, NOT as a formula: the spec is explicit
  // that rewards are not a published function of any number, and nothing
  // here multiplies it by anything.
  distinctReaders: number;
  rewardedThisMonthUsdCents: number;
};

// Everyone who opted into Rewards, with enough context for a person to make
// a judgement. Deliberately no score, no ranking and no suggested amount:
// inventing one would turn "quality over a public formula" into exactly the
// formula the model says it should not be.
export async function listRewardsCandidates(): Promise<RewardsCandidate[]> {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const rows = await db
    .selectFrom("profile")
    .innerJoin("user", "user.id", "profile.userId")
    .select((eb) => [
      "profile.userId as userId",
      "user.name as name",
      "profile.code as code",
      "profile.verifiedCategory as verifiedCategory",
      "profile.rewardsJoinedAt as joinedRewardsAt",
      eb
        .selectFrom("post")
        .select((inner) => inner.fn.countAll<number>().as("count"))
        .whereRef("post.authorId", "=", "profile.userId")
        .where("post.publishedAt", "is not", null)
        .as("publishedArticles"),
      eb
        .selectFrom("postRead")
        .innerJoin("post", "post.id", "postRead.postId")
        .select((inner) => inner.fn.count<number>("postRead.userId").distinct().as("count"))
        .whereRef("post.authorId", "=", "profile.userId")
        .whereRef("postRead.userId", "!=", "profile.userId")
        .as("distinctReaders"),
      eb
        .selectFrom("earningsEntry")
        .select((inner) =>
          inner.fn.coalesce(inner.fn.sum<number>("amountUsdCents"), inner.val(0)).as("total"),
        )
        .whereRef("earningsEntry.userId", "=", "profile.userId")
        .where("earningsEntry.kind", "=", "reward")
        .where("earningsEntry.createdAt", ">=", monthStart)
        .as("rewardedThisMonthUsdCents"),
    ])
    .where("profile.rewardsJoinedAt", "is not", null)
    .where("profile.verifiedCategory", "is not", null)
    .orderBy("profile.rewardsJoinedAt", "asc")
    .execute();

  return rows.map((row) => ({
    userId: row.userId,
    name: row.name,
    code: row.code,
    verifiedCategory: row.verifiedCategory,
    joinedRewardsAt: row.joinedRewardsAt as Date,
    publishedArticles: Number(row.publishedArticles ?? 0),
    distinctReaders: Number(row.distinctReaders ?? 0),
    rewardedThisMonthUsdCents: Number(row.rewardedThisMonthUsdCents ?? 0),
  }));
}
