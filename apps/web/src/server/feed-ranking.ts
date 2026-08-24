import { sql } from "kysely";
import { db } from "@/server/db/client";

// ─── The Reach Engine's one scorer (plan §03) ────────────────────────────
// Every weight is a named constant here and nowhere else. Tuning is a
// one-line change; the plan's staff report (Phase D) is what justifies a
// tune, never vibes.

// Engagement weights — the ladder counts each rung once (a completed read
// is ALSO a meaningful read and a qualified view; the SQL below counts
// each row into exactly one bucket so nothing is double-counted).
export const W_QUALIFIED_VIEW = 1; // opened (postRead row, author excluded)
export const W_MEANINGFUL_READ = 3; // ≥30s dwell + ≥40% scroll
export const W_COMPLETED_READ = 5; // reached the end
export const W_LIKE = 6;
export const W_BOOKMARK = 10;
export const W_COMMENT = 14; // a reader's comment
export const W_AUTHOR_REPLY = 8; // the author replying on their own post

// Freshness: reach = ln(1+E) / (1 + age_hours/DECAY_HOURS)^DECAY_POWER.
// ~3-day half-life — articles are long-form, not tweets.
export const DECAY_HOURS = 72;
export const DECAY_POWER = 1.3;

// Bump when the formula changes so mixed-version rows are detectable.
export const SCORE_VERSION = 1;

// How stale postScore may get before a feed request triggers a refresh.
// This app has no job scheduler; refresh-on-demand behind an advisory
// lock is the launch-scale equivalent of the plan's 15-minute cron — the
// same refreshScores() is what a real cron would call later.
export const SCORE_MAX_AGE_MS = 15 * 60 * 1000;

// Freshness-only baseline for a post with no score row yet (published
// seconds ago, before any refresh ran) — keeps brand-new posts rankable
// immediately instead of invisible until the next refresh (§06).
export const FRESH_BASELINE = 1.0;

// Recompute every published post's reach score in one statement.
// Self-engagement is excluded in every term: the author's own reads never
// create postRead rows (the view route drops them)… but their reactions/
// bookmarks/comments could — so each subquery filters the author out,
// and the author's comments on their own post count as author replies
// instead. Serialized behind a transaction-scoped advisory lock so two
// concurrent refreshes can't interleave.
export async function refreshScores(): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await sql`select pg_advisory_xact_lock(874512)`.execute(trx);

    // Re-check staleness inside the lock — the refresh that was holding
    // the lock a moment ago probably already did the work.
    const newest = await trx
      .selectFrom("postScore")
      .select(sql<Date | null>`max("computedAt")`.as("newest"))
      .executeTakeFirst();
    if (newest?.newest && Date.now() - new Date(newest.newest).getTime() < SCORE_MAX_AGE_MS) {
      return;
    }

    await sql`
      insert into "postScore" ("postId", "score", "scoreVersion", "computedAt")
      select
        p."id",
        ln(1 + (
          ${sql.lit(W_QUALIFIED_VIEW)}::float * coalesce(r."opens", 0)
          + ${sql.lit(W_MEANINGFUL_READ)}::float * coalesce(r."meaningfuls", 0)
          + ${sql.lit(W_COMPLETED_READ)}::float * coalesce(r."completeds", 0)
          + ${sql.lit(W_LIKE)}::float * coalesce(l."likes", 0)
          + ${sql.lit(W_BOOKMARK)}::float * coalesce(b."bookmarks", 0)
          + ${sql.lit(W_COMMENT)}::float * coalesce(c."readerComments", 0)
          + ${sql.lit(W_AUTHOR_REPLY)}::float * coalesce(c."authorReplies", 0)
        ))
        / power(1 + (extract(epoch from (now() - p."publishedAt")) / 3600.0) / ${sql.lit(DECAY_HOURS)}::float, ${sql.lit(DECAY_POWER)}::float)
        as "score",
        ${sql.lit(SCORE_VERSION)} as "scoreVersion",
        now() as "computedAt"
      from "post" p
      left join lateral (
        select
          count(*) filter (where pr."meaningfulAt" is null) as "opens",
          count(*) filter (where pr."meaningfulAt" is not null and pr."completedAt" is null) as "meaningfuls",
          count(*) filter (where pr."completedAt" is not null) as "completeds"
        from "postRead" pr
        where pr."postId" = p."id" and pr."userId" != p."authorId"
      ) r on true
      left join lateral (
        select count(*) as "likes"
        from "postReaction" x
        where x."postId" = p."id" and x."value" = 'like' and x."userId" != p."authorId"
      ) l on true
      left join lateral (
        select count(*) as "bookmarks"
        from "bookmark" x
        where x."postId" = p."id" and x."userId" != p."authorId"
      ) b on true
      left join lateral (
        select
          count(*) filter (where x."authorId" != p."authorId") as "readerComments",
          count(*) filter (where x."authorId" = p."authorId") as "authorReplies"
        from "comment" x
        where x."postId" = p."id"
      ) c on true
      where p."publishedAt" is not null
      on conflict ("postId") do update set
        "score" = excluded."score",
        "scoreVersion" = excluded."scoreVersion",
        "computedAt" = excluded."computedAt"
    `.execute(trx);

    // Posts that got unpublished/deleted keep no score row.
    await sql`
      delete from "postScore" s
      where not exists (
        select 1 from "post" p where p."id" = s."postId" and p."publishedAt" is not null
      )
    `.execute(trx);
  });
}

// Refresh only when stale — the cheap pre-check callers use per feed
// request. A failed refresh keeps serving the previous scores (the feed
// query COALESCEs missing rows to the freshness baseline anyway).
export async function ensureFreshScores(): Promise<void> {
  const newest = await db
    .selectFrom("postScore")
    .select(sql<Date | null>`max("computedAt")`.as("newest"))
    .executeTakeFirst();
  const stale =
    !newest?.newest || Date.now() - new Date(newest.newest).getTime() >= SCORE_MAX_AGE_MS;
  if (!stale) return;
  try {
    await refreshScores();
  } catch (error) {
    console.error("[feed-ranking] score refresh failed; serving previous scores", error);
  }
}
