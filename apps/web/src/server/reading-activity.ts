import { estimateReadMinutesRaw } from "@/lib/feed-format";
import { db } from "./db/client";

export type ReadingActivityStats = {
  thisMonth: { articlesRead: number; avgMinutes: number };
  lifetime: { articlesRead: number; avgMinutes: number };
  readingDaysThisMonth: number;
};

// What a reader has read, as the profile page reports it.
//
// Extracted from `/id/[code]/page.tsx`, where it was a local function, so the
// native profile can show the same figures. It is the same reason
// `article-view.ts` exists: a server component can compute whatever it likes,
// and a phone has no server component to compute it in. Two copies of this
// arithmetic would eventually disagree about what a reader had read, on the
// same account, on two screens.
//
// Reading activity is deliberately PUBLIC (unlike bookmarks) — the founder's
// call: the product goal is encouraging reading by letting friends see and
// compare. So this is shown to every visitor, not gated to the owner.
//
// "avg reading time" has no real time-on-page tracking anywhere in this app —
// there is no instrumentation for it. Rather than fabricate a plausible-
// looking duration, this reuses the same word-count estimate already shown as
// every card's "X min read", averaged over the articles this reader has
// actually read. An honest number under the app's one existing definition of
// "reading time", not a measurement of time actually spent.
export async function getReadingActivityStats(userId: string): Promise<ReadingActivityStats> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const reads = await db
    .selectFrom("postRead")
    .innerJoin("post", "post.id", "postRead.postId")
    .select(["postRead.createdAt", "post.content"])
    .where("postRead.userId", "=", userId)
    .execute();

  const thisMonthReads = reads.filter((row) => new Date(row.createdAt) >= monthStart);

  function averageMinutes(rows: typeof reads) {
    if (rows.length === 0) return 0;
    const total = rows.reduce((sum, row) => sum + estimateReadMinutesRaw(row.content), 0);
    return total / rows.length;
  }

  const readingDaysThisMonth = new Set(
    thisMonthReads.map((row) => new Date(row.createdAt).toDateString()),
  ).size;

  return {
    thisMonth: { articlesRead: thisMonthReads.length, avgMinutes: averageMinutes(thisMonthReads) },
    lifetime: { articlesRead: reads.length, avgMinutes: averageMinutes(reads) },
    readingDaysThisMonth,
  };
}
