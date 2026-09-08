import { sql } from "kysely";
import type { PostPreview } from "@/lib/types";
import { articleMatchTags } from "@/lib/taxonomy";
import { getTaxonomyLabelMap } from "@/server/taxonomy";
import { db } from "@/server/db/client";
import {
  AFF_BOOKMARK,
  AFF_COMMENT,
  AFF_COMPLETED_READ,
  AFF_LIKE,
  AFF_MEANINGFUL_READ,
  AFF_SHARE,
  AFFINITY_WINDOW_DAYS,
  buildTopicAffinity,
  CANDIDATE_POOL_SIZE,
  ensureFreshScores,
  EXPLORATION_MAX_AGE_DAYS,
  EXPLORATION_MAX_IMPRESSIONS,
  FRESH_BASELINE,
  IMPRESSION_REST_COUNT,
  IMPRESSION_REST_DAYS,
  MEANINGFUL_REST_DAYS,
  OPEN_REST_DAYS,
  personalizeAndRank,
  type TopicSignalRow,
} from "@/server/feed-ranking";
import { memberOfWriterIds } from "@/server/membership-access";
import { getPublishedLanguages, getRecentPublishedPosts } from "@/server/post-preview";
import type { VisitorLanguages } from "@/lib/visitor-language";
import type { auth } from "@/server/auth";
import {
  commentCountExpr,
  postPreviewSelect,
  toPostPreview,
} from "@/server/post-preview";

// The personalized home feed (Reach Engine Phase C). Stages, per plan §02:
//   S2 hard filters in SQL — language, read-rest (90d after a meaningful
//      read / 14d after a bare open), impression-rest (4+ unclicked
//      on-screen shows in the last 14 days), never their own posts;
//   S3 base reach score (postScore, COALESCEd to the freshness baseline
//      for brand-new posts);
//   S4 personalization multipliers — onboarding interests, topic affinity
//      read off the reader's own likes/saves/shares/comments/reads and
//      dislikes (0073), follows, impression fade — and S5 author/category
//      caps in personalizeAndRank — pure app code over a 120-candidate
//      pool, swappable for a ranking service later without touching this
//      query (plan §08).
//
// Nothing here asks the reader anything. The founder's rule: we already
// know what someone likes from what they do, so the feed reads that
// instead of putting buttons in front of them.
//
// Paging: the ranking is personal and changes as the reader reads, so a
// numeric offset would drift between pages. Instead the client sends the
// ids it has already shown (`excludeIds`) and the same pipeline runs over
// everything else — page two is simply "the best of what you have not
// seen", exactly as page one was. A "Load more" is bounded by
// HOME_FEED_MAX_EXCLUDE ids, which is more than anyone scrolls in a sitting.
export const HOME_FEED_PAGE_SIZE = 24;
export const HOME_FEED_MAX_EXCLUDE = 480;

// Everything this reader has DONE, rolled up onto the topics the articles
// carry. One statement rather than six round trips, and bounded by
// AFFINITY_WINDOW_DAYS so a taste they have moved on from fades out.
//
// Their own articles are excluded: reading your own piece back says
// nothing about what you want to be shown. Comments are counted once per
// post — a long thread is one opinion about the subject, not five.
async function readerTopicSignals(viewerId: string): Promise<TopicSignalRow[]> {
  const since = sql<Date>`now() - make_interval(days => ${sql.lit(AFFINITY_WINDOW_DAYS)})`;
  const result = await sql<TopicSignalRow>`
    with "signal" as (
      select
        pr."postId" as "postId",
        case when pr."completedAt" is not null
             then ${sql.lit(AFF_COMPLETED_READ)}::float
             else ${sql.lit(AFF_MEANINGFUL_READ)}::float end as "weight",
        false as "isDislike"
      from "postRead" pr
      where pr."userId" = ${viewerId}
        and (pr."meaningfulAt" is not null or pr."completedAt" is not null)
        and coalesce(pr."completedAt", pr."meaningfulAt") > ${since}
      union all
      select x."postId", ${sql.lit(AFF_LIKE)}::float, false
      from "postReaction" x
      where x."userId" = ${viewerId} and x."value" = 'like' and x."createdAt" > ${since}
      union all
      select x."postId", 0::float, true
      from "postReaction" x
      where x."userId" = ${viewerId} and x."value" = 'dislike' and x."createdAt" > ${since}
      union all
      select b."postId", ${sql.lit(AFF_BOOKMARK)}::float, false
      from "bookmark" b
      where b."userId" = ${viewerId} and b."createdAt" > ${since}
      union all
      select distinct c."postId", ${sql.lit(AFF_COMMENT)}::float, false
      from "comment" c
      where c."authorId" = ${viewerId} and c."createdAt" > ${since}
      union all
      select sh."postId", ${sql.lit(AFF_SHARE)}::float, false
      from "postShare" sh
      where sh."userId" = ${viewerId} and sh."createdAt" > ${since}
    )
    select
      t."tag" as "tag",
      coalesce(sum(s."weight"), 0)::float as "positive",
      (count(distinct s."postId") filter (where s."isDislike"))::int as "dislikedPosts"
    from "signal" s
    join "post" p on p."id" = s."postId"
    cross join lateral unnest(
      array_remove(array_append(p."topicTags", p."primaryCategory"), null)
    ) as t("tag")
    where p."authorId" <> ${viewerId}
    group by t."tag"
  `.execute(db);
  return result.rows;
}

export async function getHomeFeed(
  viewerId: string,
  languages: string[] | undefined,
  limit = HOME_FEED_PAGE_SIZE,
  excludeIds: string[] = [],
): Promise<PostPreview[]> {
  await ensureFreshScores();

  let query = db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .leftJoin("postScore", "postScore.postId", "post.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .select(["post.primaryCategory", "post.topicTags"])
    .select(sql<number | null>`"postScore"."score"`.as("reachScore"))
    .where("post.publishedAt", "is not", null)
    .where("post.authorId", "!=", viewerId)
    .where((eb) =>
      eb.not(
        eb.exists(
            eb
              .selectFrom("postRead as pr")
              .select("pr.userId")
              .whereRef("pr.postId", "=", "post.id")
              .where("pr.userId", "=", viewerId)
              .where((web) =>
                web.or([
                  web.and([
                    web("pr.meaningfulAt", "is not", null),
                    web(
                      "pr.meaningfulAt",
                      ">",
                      sql<Date>`now() - make_interval(days => ${sql.lit(MEANINGFUL_REST_DAYS)})`,
                    ),
                  ]),
                  web.and([
                    web("pr.meaningfulAt", "is", null),
                    web(
                      "pr.createdAt",
                      ">",
                      sql<Date>`now() - make_interval(days => ${sql.lit(OPEN_REST_DAYS)})`,
                    ),
                  ]),
                ]),
              ),
        ),
      ),
    )
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom("postImpression as pi")
            .select("pi.userId")
            .whereRef("pi.postId", "=", "post.id")
            .where("pi.userId", "=", viewerId)
            .where("pi.count", ">=", IMPRESSION_REST_COUNT)
            .where(
              "pi.lastShownAt",
              ">",
              sql<Date>`now() - make_interval(days => ${sql.lit(IMPRESSION_REST_DAYS)})`,
            ),
        ),
      ),
    );
  if (languages && languages.length > 0) {
    query = query.where("post.language", "in", languages);
  }
  if (excludeIds.length > 0) {
    query = query.where("post.id", "not in", excludeIds);
  }

  const candidates = await query
    .orderBy(sql`coalesce("postScore"."score", ${sql.lit(FRESH_BASELINE)})`, "desc")
    .orderBy("post.publishedAt", "desc")
    .limit(CANDIDATE_POOL_SIZE)
    .execute();

  // NOTE: zero candidates does NOT mean an empty page — the thin-catalog
  // backfill below still runs (this exact early-return was the founder's
  // reported "my feed is blank" bug: every post filtered by read-rest /
  // own-post exclusion left nothing to personalize, and the function
  // returned before backfill existed).
  // Which writers this reader already pays, so their member-only articles
  // carry the chip and nobody else's do. Needed by the ranked page and by
  // the backfill, which runs even when there were no candidates, so it sits
  // outside both rather than inside the branch that happens to be first.
  const memberWriterIds = await memberOfWriterIds(viewerId);

  let page: PostPreview[] = [];
  if (candidates.length > 0) {
  const candidateIds = candidates.map((row) => row.id);

  // Personalization context — four cheap lookups in parallel.
  const [profileRow, followRows, impressionRows, affinityRows] = await Promise.all([
    db.selectFrom("profile").select("interests").where("userId", "=", viewerId).executeTakeFirst(),
    db.selectFrom("follow").select("followingId").where("followerId", "=", viewerId).execute(),
    db
      .selectFrom("postImpression")
      .select(["postId", "count"])
      .where("userId", "=", viewerId)
      .where("postId", "in", candidateIds)
      .execute(),
    readerTopicSignals(viewerId),
  ]);

  const topicAffinity = buildTopicAffinity(affinityRows);

  // Exploration queue (plan §06): candidates young enough for an audition
  // and still under their total-impression budget across all readers,
  // ordered least-exposed first (fewest total shows, then newest) — the
  // slot always goes to whoever has had the least chance so far.
  const explorationRows = await db
    .selectFrom("post")
    .select("post.id")
    .select(
      sql<number>`(select coalesce(sum("tpi"."count"), 0) from "postImpression" tpi where "tpi"."postId" = "post"."id")`.as(
        "totalShows",
      ),
    )
    .where("post.id", "in", candidateIds)
    .where(
      "post.publishedAt",
      ">",
      sql<Date>`now() - make_interval(days => ${sql.lit(EXPLORATION_MAX_AGE_DAYS)})`,
    )
    .where((eb) =>
      eb(
        eb
          .selectFrom("postImpression as tpi")
          .select(sql<number>`coalesce(sum("tpi"."count"), 0)`.as("total"))
          .whereRef("tpi.postId", "=", "post.id"),
        "<",
        EXPLORATION_MAX_IMPRESSIONS,
      ),
    )
    .orderBy("totalShows", "asc")
    .orderBy("post.publishedAt", "desc")
    .execute();

  const ranked = personalizeAndRank(
    candidates.map((row) => ({
      ...row,
      matchTags: [...articleMatchTags(row.primaryCategory, row.topicTags)],
      capCategory: row.primaryCategory,
      baseScore: row.reachScore ?? FRESH_BASELINE,
    })),
    {
      interests: new Set(profileRow?.interests ?? []),
      topicAffinity,
      followedAuthorIds: new Set(followRows.map((row) => row.followingId)),
      impressionCounts: new Map(impressionRows.map((row) => [row.postId, row.count])),
    },
    limit,
    explorationRows.map((row) => row.id),
  );

  const rankedLabels = await getTaxonomyLabelMap();
  page = ranked.map((row) => toPostPreview(row, rankedLabels, memberWriterIds));
  }
  if (page.length >= limit) return page;

  // Thin-catalog backfill: on a small platform the strict no-repeat
  // filters (read-rest, impression-rest, never-own-posts) can empty the
  // page entirely — and an empty home is worse than a repeat. Fill the
  // remaining slots with everything those filters excluded (own posts and
  // resting reads included), score-ranked, BELOW every primary pick — so
  // rest becomes a demotion when content is scarce, never a blank screen.
  // The hard language filter is the one exclusion that stays absolute.
  const pickedIds = new Set([...page.map((post) => post.id), ...excludeIds]);
  let backfillQuery = db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .leftJoin("postScore", "postScore.postId", "post.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .where("post.publishedAt", "is not", null);
  if (languages && languages.length > 0) {
    backfillQuery = backfillQuery.where("post.language", "in", languages);
  }
  if (pickedIds.size > 0) {
    backfillQuery = backfillQuery.where("post.id", "not in", [...pickedIds]);
  }
  const backfill = await backfillQuery
    .orderBy(sql`coalesce("postScore"."score", ${sql.lit(FRESH_BASELINE)})`, "desc")
    .orderBy("post.publishedAt", "desc")
    .limit(limit - page.length)
    .execute();

  const backfillLabels = await getTaxonomyLabelMap();
  return [...page, ...backfill.map((row) => toPostPreview(row, backfillLabels, memberWriterIds))];
}

export type HomeFeedPage = {
  posts: PostPreview[];
  // Whether another "Load more" is worth offering. A short page means the
  // catalogue (after the reader's own filters) has run out.
  hasMore: boolean;
  // Signed-in readers only: the languages the hard filter applied, so the
  // page can print the right empty state.
  languages: string[] | undefined;
  needsLanguagePrompt: boolean;
  // Signed-out visitors only: the mix this page was composed with, and the
  // languages there is actually anything to read in — together they are
  // everything the language bar needs to state the truth and offer a change.
  visitorLanguages?: VisitorLanguages | null;
  publishedLanguages?: string[];
};

type Session = Awaited<ReturnType<typeof auth.api.getSession>>;

// One definition of "the home feed for this request", shared by the page
// (first render) and the /api/feed/page route (every "Load more"), so the
// two cannot disagree about who sees what:
//   signed in  → the personalized feed, hard-filtered to their languages,
//                paged by the ids already shown;
//   signed out → trending, every language present, composed so the visitor's
//                own language leads and a second language is offered rather
//                than crowding it out (server/visitor-language.ts), paged by
//                offset.
export async function getHomeFeedPage({
  session,
  visitorLanguages,
  excludeIds = [],
  offset = 0,
  limit = HOME_FEED_PAGE_SIZE,
}: {
  session: Session;
  /** Signed-out visitors only; null when nothing about them is known. */
  visitorLanguages: VisitorLanguages | null;
  excludeIds?: string[];
  offset?: number;
  limit?: number;
}): Promise<HomeFeedPage> {
  if (!session) {
    const [posts, publishedLanguages] = await Promise.all([
      getRecentPublishedPosts(limit, visitorLanguages, offset),
      getPublishedLanguages(),
    ]);
    return {
      posts,
      // The same wall the signed-in branch reports, and for the same reason.
      // `offset` arrives already clamped to HOME_FEED_MAX_EXCLUDE (see the
      // route), so without the second condition a client that keeps asking is
      // told `hasMore: true` forever while being served the same page — the
      // offset cannot advance past the clamp. A browser never noticed: it
      // takes more published articles than Bookween has to reach the wall at
      // all. A cache-backed client that trusts `hasMore` pages until it is
      // stopped.
      hasMore: posts.length === limit && offset + posts.length < HOME_FEED_MAX_EXCLUDE,
      languages: undefined,
      needsLanguagePrompt: false,
      visitorLanguages,
      publishedLanguages,
    };
  }

  const profile = await db
    .selectFrom("profile")
    .select("languages")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  const languages = profile && profile.languages.length > 0 ? profile.languages : undefined;
  const posts = await getHomeFeed(session.user.id, languages, limit, excludeIds);
  return {
    posts,
    hasMore: posts.length === limit && excludeIds.length + posts.length < HOME_FEED_MAX_EXCLUDE,
    languages,
    needsLanguagePrompt: !languages,
  };
}
