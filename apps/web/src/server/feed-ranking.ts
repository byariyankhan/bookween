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

// Freshness: reach = (1 + ln(1+E)) / (1 + age_hours/DECAY_HOURS)^DECAY_POWER.
// The leading 1 is the freshness baseline INSIDE the score — a brand-new
// zero-engagement post starts at 1.0 (not 0), so personalization
// multipliers have something to act on and a fresh post decays exactly
// like the COALESCE baseline used for posts with no score row yet.
// ~3-day half-life — articles are long-form, not tweets.
export const DECAY_HOURS = 72;
export const DECAY_POWER = 1.3;

// Bump when the formula changes so mixed-version rows are detectable.
export const SCORE_VERSION = 2;

// How stale postScore may get before a feed request triggers a refresh.
// This app has no job scheduler; refresh-on-demand behind an advisory
// lock is the launch-scale equivalent of the plan's 15-minute cron — the
// same refreshScores() is what a real cron would call later.
export const SCORE_MAX_AGE_MS = 15 * 60 * 1000;

// Freshness-only baseline for a post with no score row yet (published
// seconds ago, before any refresh ran) — keeps brand-new posts rankable
// immediately instead of invisible until the next refresh (§06).
export const FRESH_BASELINE = 1.0;

// ─── Personalization (plan §04) — per-reader multipliers, clamped ──────
export const INTEREST_BOOST = 1.25; // per matching tag with profile.interests
export const INTEREST_CAP = 1.75;
export const HISTORY_BOOST = 1.15; // per matching tag with their real reading history
export const HISTORY_CAP = 1.45;
export const FOLLOW_BOOST = 1.2; // author they follow (Following tab serves the full need)
export const IMPRESSION_FADE = 0.6; // per unclicked on-screen show
export const CLAMP_MIN = 0.35; // combined multiplier bounds — one perfect match
export const CLAMP_MAX = 2.5; //   can never bury everything else (or vice versa)

// ─── Explicit topic controls (0073) — "More/Less like this" ────────────
// Everything above is INFERRED: what they ticked at onboarding, what they
// read, who they follow. These two are what the reader ASKED for, out
// loud, at the end of an article — so they are stronger per match than
// the history boost, and they apply OUTSIDE the clamp above (see
// personalizeAndRank). The clamp is there so no inference can bury the
// feed; a reader's own instruction is not an inference, and clamping it
// to the same band would make the control feel broken.
export const TOPIC_MORE_BOOST = 1.4; // per tag they asked for more of
export const TOPIC_MORE_CAP = 2.0;
export const TOPIC_LESS_FADE = 0.5; // per tag they asked for less of
export const TOPIC_LESS_FLOOR = 0.2; // still a demotion, never a filter

// ─── Repetition control (plan §05) ─────────────────────────────────────
export const IMPRESSION_REST_COUNT = 4; // shows with no click → rest
export const IMPRESSION_REST_DAYS = 14;
export const MEANINGFUL_REST_DAYS = 90; // really read → rests 90 days
export const OPEN_REST_DAYS = 14; // merely opened → rests 14 days
export const IMPRESSION_RETENTION_DAYS = 90; // rows expire after this

// ─── Page composition (plan §05) ───────────────────────────────────────
export const AUTHOR_CAP_PER_PAGE = 2;
export const CATEGORY_CAP_PER_PAGE = 4;
export const CANDIDATE_POOL_SIZE = 120;
export const HISTORY_TOP_TAGS = 5;

// ─── Exploration (plan §06) — new articles get a fair audition ─────────
export const EXPLORATION_SLOT_INTERVAL = 8; // 1 card in 8
export const EXPLORATION_MAX_AGE_DAYS = 7; // "recent" = this young
export const EXPLORATION_MAX_IMPRESSIONS = 100; // audition budget: total shows
export const ANON_LANGUAGE_BOOST = 1.25; // guests: browser language, soft boost only

export type RankableCandidate = {
  id: string;
  authorId: string;
  // Personalization matches on these (article topicTags + its primary
  // slug — see taxonomy.ts articleMatchTags); the diversity cap uses the
  // broad primary alone, per the founder's core taxonomy rule.
  matchTags: string[];
  capCategory: string | null;
  baseScore: number;
};

export type PersonalizationContext = {
  interests: Set<string>;
  historyTags: Set<string>;
  followedAuthorIds: Set<string>;
  impressionCounts: Map<string, number>;
  // Topic slugs the reader explicitly asked for more / less of (0073).
  // Optional so callers that predate the control still type-check.
  topicMore?: Set<string>;
  topicLess?: Set<string>;
};

// Pure ranking: multiply the base reach score by the reader's clamped
// personalization, sort, then compose the page under the author/category
// caps. Kept side-effect free so it can be unit-tested and later swapped
// for a model scorer without touching the query layer (plan §08).
export function personalizeAndRank<T extends RankableCandidate>(
  candidates: T[],
  ctx: PersonalizationContext,
  limit: number,
  // Exploration queue (plan §06): candidate ids eligible for the 1-in-8
  // audition slot — young posts still under their impression budget —
  // ordered LEAST-exposed first (fewest total shows, then newest). Every
  // EXPLORATION_SLOT_INTERVAL-th page position goes to the first unused
  // queue entry that fits the caps; with none left, the slot falls back
  // to normal ranking. Least-exposed-first is what makes it an audition:
  // the slot always goes to whoever has had the least chance so far, not
  // to whichever young post already ranks well anyway.
  explorationQueue: string[] = [],
): T[] {
  const scored = candidates.map((candidate) => {
    const interestMatches = candidate.matchTags.filter((tag) => ctx.interests.has(tag)).length;
    const historyMatches = candidate.matchTags.filter((tag) => ctx.historyTags.has(tag)).length;
    const interest = Math.min(Math.pow(INTEREST_BOOST, interestMatches), INTEREST_CAP);
    const history = Math.min(Math.pow(HISTORY_BOOST, historyMatches), HISTORY_CAP);
    const follow = ctx.followedAuthorIds.has(candidate.authorId) ? FOLLOW_BOOST : 1;
    const fade = Math.pow(IMPRESSION_FADE, ctx.impressionCounts.get(candidate.id) ?? 0);
    // Inferred signals, clamped together: no amount of guessing about a
    // reader may bury the rest of the feed.
    const inferred = Math.min(Math.max(interest * history * follow * fade, CLAMP_MIN), CLAMP_MAX);
    // What they actually asked for, applied on top of the clamp. An
    // article can carry both a 'more' tag and a 'less' one — the two then
    // largely cancel, which is the honest reading of "more history, less
    // economics" on a piece about economic history.
    const moreMatches = ctx.topicMore
      ? candidate.matchTags.filter((tag) => ctx.topicMore?.has(tag)).length
      : 0;
    const lessMatches = ctx.topicLess
      ? candidate.matchTags.filter((tag) => ctx.topicLess?.has(tag)).length
      : 0;
    const asked =
      Math.min(Math.pow(TOPIC_MORE_BOOST, moreMatches), TOPIC_MORE_CAP) *
      Math.max(Math.pow(TOPIC_LESS_FADE, lessMatches), TOPIC_LESS_FLOOR);
    return { candidate, finalScore: candidate.baseScore * inferred * asked };
  });
  scored.sort((a, b) => b.finalScore - a.finalScore);

  const page: T[] = [];
  const used = new Set<string>();
  const perAuthor = new Map<string, number>();
  const perCategory = new Map<string, number>();

  function fitsCaps(candidate: T): boolean {
    if ((perAuthor.get(candidate.authorId) ?? 0) >= AUTHOR_CAP_PER_PAGE) return false;
    const category = candidate.capCategory ?? "";
    if (category && (perCategory.get(category) ?? 0) >= CATEGORY_CAP_PER_PAGE) return false;
    return true;
  }
  function take(candidate: T) {
    page.push(candidate);
    used.add(candidate.id);
    perAuthor.set(candidate.authorId, (perAuthor.get(candidate.authorId) ?? 0) + 1);
    const category = candidate.capCategory ?? "";
    if (category) perCategory.set(category, (perCategory.get(category) ?? 0) + 1);
  }

  const byId = new Map(scored.map((s) => [s.candidate.id, s.candidate]));
  while (page.length < limit) {
    const isExplorationSlot = (page.length + 1) % EXPLORATION_SLOT_INTERVAL === 0;
    let picked: T | undefined;
    if (isExplorationSlot) {
      for (const id of explorationQueue) {
        const candidate = byId.get(id);
        if (candidate && !used.has(id) && fitsCaps(candidate)) {
          picked = candidate;
          break;
        }
      }
    }
    if (!picked) {
      picked = scored.find((s) => !used.has(s.candidate.id) && fitsCaps(s.candidate))?.candidate;
    }
    if (!picked) break;
    take(picked);
  }
  return page;
}

// Recompute every published post's reach score in one statement.
// Self-engagement is excluded in every term: the author's own postRead
// rows (the view route records them for unread-badge purposes), their
// reactions and their bookmarks are all filtered out by each subquery,
// and the author's comments on their own post count as author replies
// instead of reader comments. Serialized behind a transaction-scoped
// advisory lock so two concurrent refreshes can't interleave.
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
        (1 + ln(1 + (
          ${sql.lit(W_QUALIFIED_VIEW)}::float * coalesce(r."opens", 0)
          + ${sql.lit(W_MEANINGFUL_READ)}::float * coalesce(r."meaningfuls", 0)
          + ${sql.lit(W_COMPLETED_READ)}::float * coalesce(r."completeds", 0)
          + ${sql.lit(W_LIKE)}::float * coalesce(l."likes", 0)
          + ${sql.lit(W_BOOKMARK)}::float * coalesce(b."bookmarks", 0)
          + ${sql.lit(W_COMMENT)}::float * coalesce(c."readerComments", 0)
          + ${sql.lit(W_AUTHOR_REPLY)}::float * coalesce(c."authorReplies", 0)
        )))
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

    // Impression rows only matter while the fade window is open — expire
    // them so the table never grows unbounded (plan §05).
    await sql`
      delete from "postImpression"
      where "lastShownAt" < now() - make_interval(days => ${sql.lit(IMPRESSION_RETENTION_DAYS)})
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
