import {
  earningsUsdForViews,
  MONETIZATION_MIN_FOLLOWERS,
  MONETIZATION_MIN_QUALIFIED_VIEWS,
} from "@/lib/earnings";
import { db } from "@/server/db/client";

export type MonetizationSummary = {
  qualifiedViewsTotal: number;
  qualifiedViewsThisMonth: number;
  rawViewsTotal: number;
  publishedArticles: number;
  followerCount: number;
  earningsTotalUsd: number;
  earningsThisMonthUsd: number;
};

// The writer's own monetization numbers — only ever computed for the
// session's own account (see /api/monetization/summary): qualified views
// are private to the writer, per the founder's explicit call.
//
// Qualified view = one `postRead` row per (published post by this author,
// signed-in reader), excluding the author reading their own work. See
// src/lib/earnings.ts for the full definition and the rate.
export async function getMonetizationSummary(userId: string): Promise<MonetizationSummary> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [qualifiedTotal, qualifiedThisMonth, postStats, followers] = await Promise.all([
    db
      .selectFrom("postRead")
      .innerJoin("post", "post.id", "postRead.postId")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where("post.authorId", "=", userId)
      .where("post.publishedAt", "is not", null)
      .where("postRead.userId", "!=", userId)
      .executeTakeFirstOrThrow(),
    db
      .selectFrom("postRead")
      .innerJoin("post", "post.id", "postRead.postId")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where("post.authorId", "=", userId)
      .where("post.publishedAt", "is not", null)
      .where("postRead.userId", "!=", userId)
      .where("postRead.createdAt", ">=", monthStart)
      .executeTakeFirstOrThrow(),
    db
      .selectFrom("post")
      .select((eb) => [
        eb.fn.coalesce(eb.fn.sum<string>("viewCount"), eb.val("0")).as("views"),
        eb.fn.countAll<string>().as("articles"),
      ])
      .where("authorId", "=", userId)
      .where("publishedAt", "is not", null)
      .executeTakeFirstOrThrow(),
    db
      .selectFrom("follow")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where("followingId", "=", userId)
      .executeTakeFirstOrThrow(),
  ]);

  const qualifiedViewsTotal = Number(qualifiedTotal.count);
  const qualifiedViewsThisMonth = Number(qualifiedThisMonth.count);

  return {
    qualifiedViewsTotal,
    qualifiedViewsThisMonth,
    rawViewsTotal: Number(postStats.views),
    publishedArticles: Number(postStats.articles),
    followerCount: Number(followers.count),
    earningsTotalUsd: earningsUsdForViews(qualifiedViewsTotal),
    earningsThisMonthUsd: earningsUsdForViews(qualifiedViewsThisMonth),
  };
}

// The partner-programme eligibility rule, checked server-side wherever a
// gated action actually happens (membership on, and future apply/payout
// endpoints) — the client-side routing in use-monetization-summary.ts is
// presentation over this, never the enforcement.
export async function isMonetizationEligible(userId: string): Promise<boolean> {
  const summary = await getMonetizationSummary(userId);
  return (
    summary.followerCount >= MONETIZATION_MIN_FOLLOWERS &&
    summary.qualifiedViewsTotal >= MONETIZATION_MIN_QUALIFIED_VIEWS
  );
}
