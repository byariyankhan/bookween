import { earningsBdtForViews } from "@/lib/earnings";
import { db } from "@/server/db/client";

export type MonetizationSummary = {
  qualifiedViewsTotal: number;
  qualifiedViewsThisMonth: number;
  rawViewsTotal: number;
  publishedArticles: number;
  followerCount: number;
  earningsTotalBdt: number;
  earningsThisMonthBdt: number;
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
    earningsTotalBdt: earningsBdtForViews(qualifiedViewsTotal),
    earningsThisMonthBdt: earningsBdtForViews(qualifiedViewsThisMonth),
  };
}
