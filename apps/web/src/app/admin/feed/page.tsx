import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "kysely";
import { requireAdminPage } from "@/server/admin-auth";
import { db } from "@/server/db/client";

export const metadata: Metadata = {
  title: { absolute: "Feed quality - bookween staff" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// Reach Engine §09: ranking quality is never judged on click-through
// alone — CTR-only optimization reliably breeds clickbait. Every number
// here is computed live from the real signal tables; nothing is sampled
// or estimated. The completion-vs-open gap is the clickbait detector.
async function getFeedMetrics() {
  const [reads, impressions, signals, posts] = await Promise.all([
    db
      .selectFrom("postRead")
      .select([
        sql<number>`count(*)::int`.as("opens"),
        sql<number>`count(*) filter (where "meaningfulAt" is not null)::int`.as("meaningful"),
        sql<number>`count(*) filter (where "completedAt" is not null)::int`.as("completed"),
      ])
      .executeTakeFirstOrThrow(),
    db
      .selectFrom("postImpression")
      .select([
        sql<number>`coalesce(sum("count"), 0)::int`.as("totalShows"),
        sql<number>`count(*)::int`.as("readerPostPairs"),
        sql<number>`count(*) filter (where "count" >= 4)::int`.as("restedPairs"),
      ])
      .executeTakeFirstOrThrow(),
    // The signals personalization is actually built on (0073). Nothing
    // here is a button anyone was asked to press: these are the acts
    // readers were already performing, now read as statements about the
    // subject. Shares and dislikes are the two thinnest, so they are the
    // two worth watching — a feed learning from almost no negative signal
    // is a feed that can only ever agree with itself.
    sql<{ shares: number; sharers: number; likes: number; dislikes: number; dislikers: number }>`
      select
        (select count(*)::int from "postShare") as "shares",
        (select count(distinct "userId")::int from "postShare") as "sharers",
        (select count(*)::int from "postReaction" where "value" = 'like') as "likes",
        (select count(*)::int from "postReaction" where "value" = 'dislike') as "dislikes",
        (select count(distinct "userId")::int from "postReaction" where "value" = 'dislike') as "dislikers"
    `
      .execute(db)
      .then((result) => result.rows[0]),
    db
      .selectFrom("post")
      .leftJoin("postScore", "postScore.postId", "post.id")
      .select([
        "post.title",
        "post.language",
        sql<number | null>`"postScore"."score"`.as("score"),
        sql<number>`(select count(*)::int from "postRead" pr where pr."postId" = "post"."id" and pr."userId" != "post"."authorId")`.as("opens"),
        sql<number>`(select count(*)::int from "postRead" pr where pr."postId" = "post"."id" and pr."userId" != "post"."authorId" and pr."completedAt" is not null)`.as("completed"),
        sql<number>`(select count(*)::int from "bookmark" b where b."postId" = "post"."id" and b."userId" != "post"."authorId")`.as("bookmarks"),
        sql<number>`(select count(*)::int from "postShare" ps where ps."postId" = "post"."id" and ps."userId" != "post"."authorId")`.as("shares"),
        sql<number>`(select count(*)::int from "postReaction" px where px."postId" = "post"."id" and px."value" = 'dislike' and px."userId" != "post"."authorId")`.as("dislikes"),
      ])
      .where("post.publishedAt", "is not", null)
      .orderBy(sql`"postScore"."score"`, "desc")
      .limit(30)
      .execute(),
  ]);
  return { reads, impressions, signals, posts };
}

function rate(part: number, whole: number): string {
  if (whole === 0) return "—";
  return `${((part / whole) * 100).toFixed(1)}%`;
}

export default async function AdminFeedPage() {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const { reads, impressions, signals, posts } = await getFeedMetrics();

  const summary = [
    { label: "Card shows (impressions)", value: impressions.totalShows, hint: "actually on screen ≥1s" },
    { label: "Opens (qualified)", value: reads.opens, hint: "one per reader per article" },
    { label: "Meaningful reads", value: reads.meaningful, hint: "≥30s dwell + ≥40% scroll" },
    { label: "Meaningful rate", value: rate(reads.meaningful, reads.opens), hint: "of opens" },
    { label: "Completed reads", value: reads.completed, hint: "reached the end" },
    { label: "Completion rate", value: rate(reads.completed, reads.opens), hint: "the clickbait detector" },
    { label: "Impression-rested pairs", value: impressions.restedPairs, hint: "shown 4+ times, no click" },
    { label: "Likes", value: signals?.likes ?? 0, hint: "boosts the topic for that reader" },
    { label: "Shares", value: signals?.shares ?? 0, hint: "the strongest positive signal" },
    { label: "Readers who shared", value: signals?.sharers ?? 0, hint: "distinct accounts" },
    { label: "Dislikes", value: signals?.dislikes ?? 0, hint: "per-reader only, never global" },
    { label: "Readers who disliked", value: signals?.dislikers ?? 0, hint: "distinct accounts" },
  ];

  return (
    <main className="mx-auto min-h-screen max-w-[1080px] bg-canvas px-6 py-10 text-text">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Feed quality</h1>
          <p className="mt-1 text-sm text-text-muted">
            The Reach Engine&apos;s real numbers — never click-through alone. High opens with low
            completion on a post is the clickbait signal.
          </p>
        </div>
        <nav className="flex gap-3 text-sm">
          <Link href="/admin/verification" className="text-accent hover:underline">Verification</Link>
          <Link href="/admin/monetization" className="text-accent hover:underline">Payouts & Rewards</Link>
          <Link href="/admin/users" className="text-accent hover:underline">Users</Link>
        </nav>
      </header>

      <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {summary.map((item) => (
          <div key={item.label} className="rounded-card border border-border bg-surface px-4 py-3">
            <p className="text-xs text-text-muted">{item.label}</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{item.value}</p>
            <p className="mt-0.5 text-[11px] text-text-muted">{item.hint}</p>
          </div>
        ))}
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-text-muted">
          Top posts by reach score
        </h2>
        <div className="mt-3 overflow-x-auto rounded-card border border-border">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-border bg-surface text-left text-xs uppercase text-text-muted">
                <th className="px-4 py-2 font-semibold">Post</th>
                <th className="px-3 py-2 font-semibold">Lang</th>
                <th className="px-3 py-2 text-right font-semibold">Score</th>
                <th className="px-3 py-2 text-right font-semibold">Opens</th>
                <th className="px-3 py-2 text-right font-semibold">Completed</th>
                <th className="px-3 py-2 text-right font-semibold">Compl. rate</th>
                <th className="px-3 py-2 text-right font-semibold">Bookmarks</th>
                <th className="px-3 py-2 text-right font-semibold">Shares</th>
                <th className="px-3 py-2 text-right font-semibold">Dislikes</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((post) => (
                <tr key={post.title} className="border-b border-border last:border-0">
                  <td className="max-w-[320px] truncate px-4 py-2">{post.title}</td>
                  <td className="px-3 py-2 text-text-muted">{post.language ?? "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{post.score?.toFixed(3) ?? "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{post.opens}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{post.completed}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{rate(post.completed, post.opens)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{post.bookmarks}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{post.shares}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{post.dislikes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
