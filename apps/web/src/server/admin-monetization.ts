import { sql } from "kysely";
import { WRITER_REVENUE_SHARE_PERCENT } from "@/lib/payments";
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
  publishedArticles: number;
  // Distinct signed-in readers who read this writer's work, ever. Shown as
  // context for a human decision, NOT as a formula: the spec is explicit
  // that rewards are not a published function of any number, and nothing
  // here multiplies it by anything.
  distinctReaders: number;
  rewardedThisMonthUsdCents: number;
  // Membership traction (founder's ask, 2026-09-01): the team judges
  // rewards with the writer's paying readership in view. Context, like
  // everything else in this row — never an input to a formula.
  activeMembers: number;
  membershipMonthlyUsdCents: number;
};

// Every Verified Publisher — Rewards has no opt-in (founder's rule,
// 2026-09-01: verification IS the enrollment), so the list is the whole
// verified roster, with enough context for a person to make a judgement.
// Deliberately no score, no ranking and no suggested amount: inventing one
// would turn "quality over a public formula" into exactly the formula the
// model says it should not be.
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
      eb
        .selectFrom("membership")
        .select((inner) => inner.fn.countAll<number>().as("count"))
        .whereRef("membership.writerId", "=", "profile.userId")
        .where("membership.status", "=", "active")
        .as("activeMembers"),
      eb
        .selectFrom("membership")
        .select((inner) =>
          inner.fn.coalesce(inner.fn.sum<number>("priceUsdCents"), inner.val(0)).as("total"),
        )
        .whereRef("membership.writerId", "=", "profile.userId")
        .where("membership.status", "=", "active")
        .as("membershipMonthlyUsdCents"),
    ])
    .where("profile.verifiedCategory", "is not", null)
    .execute();

  return (
    rows
      .map((row) => ({
        userId: row.userId,
        name: row.name,
        code: row.code,
        verifiedCategory: row.verifiedCategory,
        publishedArticles: Number(row.publishedArticles ?? 0),
        distinctReaders: Number(row.distinctReaders ?? 0),
        rewardedThisMonthUsdCents: Number(row.rewardedThisMonthUsdCents ?? 0),
        activeMembers: Number(row.activeMembers ?? 0),
        membershipMonthlyUsdCents: Number(row.membershipMonthlyUsdCents ?? 0),
      }))
      // Membership traction ranks the list (founder's rule, 2026-09-01):
      // the writers readers pay for sit on top. An ORDERING is not a
      // formula — nothing here computes an amount — it only decides who
      // the reviewing eye meets first.
      .sort(
        (a, b) =>
          b.membershipMonthlyUsdCents - a.membershipMonthlyUsdCents ||
          b.activeMembers - a.activeMembers ||
          a.name.localeCompare(b.name),
      )
  );
}

// ---------------------------------------------------------------------------
// Membership analytics (founder's ask, 2026-09-01): how many memberships
// exist, and which writers they belong to. Read-only aggregation over the
// membership table — the ledger stays the money's source of truth; these
// numbers are the recurring picture, "context, not a score", same spirit
// as the rewards panel above.
// ---------------------------------------------------------------------------

export type MembershipOverview = {
  activeCount: number;
  // Canceled but still inside the period the reader paid for — access is
  // still being served, revenue has already stopped.
  windingDownCount: number;
  startedThisMonth: number;
  // Monthly recurring gross across active memberships, and its split. The
  // split here is computed on the total rather than per membership, so it
  // can drift from the ledger by a cent or two of rounding — fine for a
  // dashboard, never a payout figure.
  monthlyGrossUsdCents: number;
  writerMonthlyUsdCents: number;
  platformMonthlyUsdCents: number;
};

export async function getMembershipOverview(): Promise<MembershipOverview> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const row = await db
    .selectFrom("membership")
    .select((eb) => [
      eb.fn
        .coalesce(
          eb.fn.sum<number>(eb.case().when("status", "=", "active").then(1).else(0).end()),
          eb.val(0),
        )
        .as("active"),
      eb.fn
        .coalesce(
          eb.fn.sum<number>(
            eb
              .case()
              .when(
                sql<boolean>`"status" = 'canceled' and "currentPeriodEnd" > ${now}`,
              )
              .then(1)
              .else(0)
              .end(),
          ),
          eb.val(0),
        )
        .as("windingDown"),
      eb.fn
        .coalesce(
          eb.fn.sum<number>(
            eb.case().when("startedAt", ">=", monthStart).then(1).else(0).end(),
          ),
          eb.val(0),
        )
        .as("startedThisMonth"),
      eb.fn
        .coalesce(
          eb.fn.sum<number>(
            eb.case().when("status", "=", "active").then(eb.ref("priceUsdCents")).else(0).end(),
          ),
          eb.val(0),
        )
        .as("gross"),
    ])
    .executeTakeFirstOrThrow();

  const gross = Number(row.gross);
  const writerShare = Math.round((gross * WRITER_REVENUE_SHARE_PERCENT) / 100);
  return {
    activeCount: Number(row.active),
    windingDownCount: Number(row.windingDown),
    startedThisMonth: Number(row.startedThisMonth),
    monthlyGrossUsdCents: gross,
    writerMonthlyUsdCents: writerShare,
    platformMonthlyUsdCents: gross - writerShare,
  };
}

export type WriterMembershipStats = {
  writerId: string;
  writerName: string;
  writerCode: string | null;
  currentPriceUsdCents: number | null;
  activeMembers: number;
  windingDown: number;
  monthlyGrossUsdCents: number;
  writerMonthlyUsdCents: number;
  platformMonthlyUsdCents: number;
};

// Every writer who has ever had a membership, heaviest earner first.
export async function listWriterMembershipStats(): Promise<WriterMembershipStats[]> {
  const now = new Date();

  const rows = await db
    .selectFrom("membership")
    .innerJoin("user", "user.id", "membership.writerId")
    .leftJoin("profile", "profile.userId", "membership.writerId")
    .select((eb) => [
      "membership.writerId as writerId",
      "user.name as writerName",
      "profile.code as writerCode",
      "profile.membershipPriceUsdCents as currentPriceUsdCents",
      eb.fn
        .coalesce(
          eb.fn.sum<number>(
            eb.case().when("membership.status", "=", "active").then(1).else(0).end(),
          ),
          eb.val(0),
        )
        .as("activeMembers"),
      eb.fn
        .coalesce(
          eb.fn.sum<number>(
            eb
              .case()
              .when(
                sql<boolean>`"membership"."status" = 'canceled' and "membership"."currentPeriodEnd" > ${now}`,
              )
              .then(1)
              .else(0)
              .end(),
          ),
          eb.val(0),
        )
        .as("windingDown"),
      eb.fn
        .coalesce(
          eb.fn.sum<number>(
            eb
              .case()
              .when("membership.status", "=", "active")
              .then(eb.ref("membership.priceUsdCents"))
              .else(0)
              .end(),
          ),
          eb.val(0),
        )
        .as("gross"),
    ])
    .groupBy(["membership.writerId", "user.name", "profile.code", "profile.membershipPriceUsdCents"])
    .execute();

  return rows
    .map((row) => {
      const gross = Number(row.gross);
      const writerShare = Math.round((gross * WRITER_REVENUE_SHARE_PERCENT) / 100);
      return {
        writerId: row.writerId,
        writerName: row.writerName,
        writerCode: row.writerCode,
        currentPriceUsdCents: row.currentPriceUsdCents,
        activeMembers: Number(row.activeMembers),
        windingDown: Number(row.windingDown),
        monthlyGrossUsdCents: gross,
        writerMonthlyUsdCents: writerShare,
        platformMonthlyUsdCents: gross - writerShare,
      };
    })
    .sort((a, b) => b.monthlyGrossUsdCents - a.monthlyGrossUsdCents);
}
