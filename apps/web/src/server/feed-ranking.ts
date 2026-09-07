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
export const W_SHARE = 12; // handed to someone outside Bookween

// Freshness: reach = (1 + ln(1+E)) / (1 + age_hours/DECAY_HOURS)^DECAY_POWER.
// The leading 1 is the freshness baseline INSIDE the score — a brand-new
// zero-engagement post starts at 1.0 (not 0), so personalization
// multipliers have something to act on and a fresh post decays exactly
// like the COALESCE baseline used for posts with no score row yet.
// ~3-day half-life — articles are long-form, not tweets.
export const DECAY_HOURS = 72;
export const DECAY_POWER = 1.3;

// Bump when the formula changes so mixed-version rows are detectable.
// 3 = shares joined the ladder.
export const SCORE_VERSION = 3;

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
export const FOLLOW_BOOST = 1.2; // author they follow (Following tab serves the full need)
export const IMPRESSION_FADE = 0.6; // per unclicked on-screen show
export const CLAMP_MIN = 0.35; // combined multiplier bounds — one perfect match
export const CLAMP_MAX = 2.5; //   can never bury everything else (or vice versa)

// ─── Topic affinity (0073) — what the reader's own behaviour says ──
// The founder's rule: we already know what someone likes. A like, a
// bookmark, a share, a comment, a long read are each a statement about
// the SUBJECT, not just the article — so they roll up onto the article's
// match tags (topicTags + primary) and move every future article on those
// topics. A dislike says the opposite. Nobody is asked to tick a box.
//
// The weights are a ladder of cost-to-the-reader, same idea as the reach
// weights above: a share or a bookmark takes deliberate effort, a
// meaningful read is one signal among a hundred.
export const AFF_MEANINGFUL_READ = 1; // ≥30s dwell + ≥40% scroll
export const AFF_COMPLETED_READ = 2; // reached the end (counts instead of, not on top of)
export const AFF_LIKE = 3;
export const AFF_COMMENT = 3;
export const AFF_BOOKMARK = 4; // kept it
export const AFF_SHARE = 4; // handed it to someone else
export const AFF_DISLIKE = -5; // per disliked post on the topic, once the guard below opens

// One dislike is a verdict on the ARTICLE — the argument, the writer, the
// day. It takes a second one on the same topic before we let it become a
// verdict on the topic, which is the difference between a feed that
// listens and a feed that overreacts to a single bad piece.
export const DISLIKE_TOPIC_MIN = 2;

// Only recent behaviour counts. A reader who spent last spring on one
// subject should not be held to it forever.
export const AFFINITY_WINDOW_DAYS = 180;

// Logarithmic and symmetric: the first few signals on a topic move the
// feed a lot, the hundredth barely moves it at all. Without the log a
// heavy reader's oldest interest would run away with the whole feed.
export const AFFINITY_SLOPE = 0.35;
export const AFFINITY_CAP = 1.9;
export const AFFINITY_FLOOR = 0.4;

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
  // Per-tag affinity, positive or negative, from the reader's own
  // behaviour — see buildTopicAffinity.
  topicAffinity: Map<string, number>;
  followedAuthorIds: Set<string>;
  impressionCounts: Map<string, number>;
};

// One row per (tag) for one reader: the weighted sum of their positive
// signals on that topic, and how many separate posts carrying it they
// disliked. Kept apart because the two combine under a rule (below)
// rather than simply adding up.
export type TopicSignalRow = {
  tag: string;
  positive: number;
  dislikedPosts: number;
};

// Fold the raw signal rows into the affinity map the ranker reads.
// The dislike side only opens once DISLIKE_TOPIC_MIN separate posts on
// that topic were disliked — see the constant.
export function buildTopicAffinity(rows: TopicSignalRow[]): Map<string, number> {
  const affinity = new Map<string, number>();
  for (const row of rows) {
    const penalty =
      row.dislikedPosts >= DISLIKE_TOPIC_MIN ? AFF_DISLIKE * row.dislikedPosts : 0;
    const raw = row.positive + penalty;
    if (raw !== 0) affinity.set(row.tag, raw);
  }
  return affinity;
}

// Symmetric log curve around 1: heavy history damps instead of running
// away, and a strong dislike can demote without ever filtering.
export function affinityMultiplier(raw: number): number {
  if (raw === 0) return 1;
  return raw > 0
    ? Math.min(1 + AFFINITY_SLOPE * Math.log1p(raw), AFFINITY_CAP)
    : Math.max(1 - AFFINITY_SLOPE * Math.log1p(-raw), AFFINITY_FLOOR);
}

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
    const interest = Math.min(Math.pow(INTEREST_BOOST, interestMatches), INTEREST_CAP);
    // Affinity sums across the article's match tags BEFORE the curve, so a
    // piece on two topics the reader loves outranks one on a single topic
    // — but the sum is what gets damped, not each tag separately.
    const affinityRaw = candidate.matchTags.reduce(
      (total, tag) => total + (ctx.topicAffinity.get(tag) ?? 0),
      0,
    );
    const affinity = affinityMultiplier(affinityRaw);
    const follow = ctx.followedAuthorIds.has(candidate.authorId) ? FOLLOW_BOOST : 1;
    const fade = Math.pow(IMPRESSION_FADE, ctx.impressionCounts.get(candidate.id) ?? 0);
    // Everything here is read off the reader's own behaviour, and it is
    // all clamped together: no reading of a reader may bury the rest of
    // the feed outright.
    const personal = Math.min(
      Math.max(interest * affinity * follow * fade, CLAMP_MIN),
      CLAMP_MAX,
    );
    return { candidate, finalScore: candidate.baseScore * personal };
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
// Dislikes are deliberately NOT in this formula: the global score is what
// every reader sees, and letting a coordinated group bury a post for
// everyone is a different product. A dislike is per-reader only (see the
// affinity constants above).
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
          + ${sql.lit(W_SHARE)}::float * coalesce(sh."shares", 0)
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
      left join lateral (
        select count(*) as "shares"
        from "postShare" x
        where x."postId" = p."id" and x."userId" != p."authorId"
      ) sh on true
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
