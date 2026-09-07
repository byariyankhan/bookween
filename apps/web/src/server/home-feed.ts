import { sql } from "kysely";
import type { PostPreview } from "@/lib/types";
import { articleMatchTags } from "@/lib/taxonomy";
import { getTaxonomyLabelMap } from "@/server/taxonomy";
import { db } from "@/server/db/client";
import {
  CANDIDATE_POOL_SIZE,
  ensureFreshScores,
  EXPLORATION_MAX_AGE_DAYS,
  EXPLORATION_MAX_IMPRESSIONS,
  FRESH_BASELINE,
  HISTORY_TOP_TAGS,
  IMPRESSION_REST_COUNT,
  IMPRESSION_REST_DAYS,
  MEANINGFUL_REST_DAYS,
  OPEN_REST_DAYS,
  personalizeAndRank,
} from "@/server/feed-ranking";
import { memberOfWriterIds } from "@/server/membership-access";
import { getRecentPublishedPosts } from "@/server/post-preview";
import { languageIdsFromAcceptLanguage } from "@/lib/languages";
import type { auth } from "@/server/auth";
import {
  commentCountExpr,
  postPreviewSelect,
  toPostPreview,
} from "@/server/post-preview";

// The personalized home feed (Reach Engine Phase C). Stages, per plan §02:
//   S2 hard filters in SQL — language, "Not interested" (hidden for good),
//      read-rest (90d after a meaningful read / 14d after a bare open,
//      unless the reader hit "Show again"), impression-rest (4+ unclicked
//      on-screen shows in the last 14 days), never their own posts;
//   S3 base reach score (postScore, COALESCEd to the freshness baseline
//      for brand-new posts);
//   S4 personalization multipliers — inferred (interests, read history,
//      follows, impression fade) and the reader's own explicit topic
//      controls, "More/Less like this" (0073) — and S5 author/category caps in
//      personalizeAndRank — pure app code over a 120-candidate pool,
//      swappable for a ranking service later without touching this query
//      (plan §08).
//
// Paging: the ranking is personal and changes as the reader reads, so a
// numeric offset would drift between pages. Instead the client sends the
// ids it has already shown (`excludeIds`) and the same pipeline runs over
// everything else — page two is simply "the best of what you have not
// seen", exactly as page one was. A "Load more" is bounded by
// HOME_FEED_MAX_EXCLUDE ids, which is more than anyone scrolls in a sitting.
export const HOME_FEED_PAGE_SIZE = 24;
export const HOME_FEED_MAX_EXCLUDE = 480;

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
            .selectFrom("feedPreference as fp")
            .select("fp.userId")
            .whereRef("fp.postId", "=", "post.id")
            .where("fp.userId", "=", viewerId)
            .where("fp.state", "=", "hidden"),
        ),
      ),
    )
    .where((eb) =>
      eb.or([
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
        eb.exists(
          eb
            .selectFrom("feedPreference as fr")
            .select("fr.userId")
            .whereRef("fr.postId", "=", "post.id")
            .where("fr.userId", "=", viewerId)
            .where("fr.state", "=", "restore"),
        ),
      ]),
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

  // Personalization context — five cheap point lookups in parallel.
  const [profileRow, followRows, impressionRows, historyRows, topicPrefRows] = await Promise.all([
    db.selectFrom("profile").select("interests").where("userId", "=", viewerId).executeTakeFirst(),
    db.selectFrom("follow").select("followingId").where("followerId", "=", viewerId).execute(),
    db
      .selectFrom("postImpression")
      .select(["postId", "count"])
      .where("userId", "=", viewerId)
      .where("postId", "in", candidateIds)
      .execute(),
    // Tags of what they MEANINGFULLY read, recent first — works even when
    // onboarding interests were skipped, and keeps adapting as taste
    // changes (plan §04).
    db
      .selectFrom("postRead")
      .innerJoin("post", "post.id", "postRead.postId")
      .select(["post.topicTags", "post.primaryCategory"])
      .where("postRead.userId", "=", viewerId)
      .where("postRead.meaningfulAt", "is not", null)
      .orderBy("postRead.meaningfulAt", "desc")
      .limit(50)
      .execute(),
    // What the reader explicitly asked for more / less of (0073) — the
    // whole set, not just the candidates': it is keyed by tag, and a
    // reader accumulates a handful of these, not thousands.
    db
      .selectFrom("feedTopicPreference")
      .select(["tag", "state"])
      .where("userId", "=", viewerId)
      .execute(),
  ]);

  const tagCounts = new Map<string, number>();
  for (const row of historyRows) {
    for (const tag of articleMatchTags(row.primaryCategory, row.topicTags)) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }
  const historyTags = new Set(
    [...tagCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, HISTORY_TOP_TAGS)
      .map(([tag]) => tag),
  );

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
      historyTags,
      followedAuthorIds: new Set(followRows.map((row) => row.followingId)),
      impressionCounts: new Map(impressionRows.map((row) => [row.postId, row.count])),
      topicMore: new Set(
        topicPrefRows.filter((row) => row.state === "more").map((row) => row.tag),
      ),
      topicLess: new Set(
        topicPrefRows.filter((row) => row.state === "less").map((row) => row.tag),
      ),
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
  // Only two exclusions stay absolute: "Not interested" and the hard
  // language filter.
  const pickedIds = new Set([...page.map((post) => post.id), ...excludeIds]);
  let backfillQuery = db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .leftJoin("postScore", "postScore.postId", "post.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .where("post.publishedAt", "is not", null)
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom("feedPreference as fp")
            .select("fp.userId")
            .whereRef("fp.postId", "=", "post.id")
            .where("fp.userId", "=", viewerId)
            .where("fp.state", "=", "hidden"),
        ),
      ),
    );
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
};

type Session = Awaited<ReturnType<typeof auth.api.getSession>>;

// One definition of "the home feed for this request", shared by the page
// (first render) and the /api/feed/page route (every "Load more"), so the
// two cannot disagree about who sees what:
//   signed in  → the personalized feed, hard-filtered to their languages,
//                paged by the ids already shown;
//   signed out → trending, all languages, Accept-Language as a soft boost,
//                paged by offset.
export async function getHomeFeedPage({
  session,
  acceptLanguage,
  excludeIds = [],
  offset = 0,
  limit = HOME_FEED_PAGE_SIZE,
}: {
  session: Session;
  acceptLanguage: string | null;
  excludeIds?: string[];
  offset?: number;
  limit?: number;
}): Promise<HomeFeedPage> {
  if (!session) {
    const posts = await getRecentPublishedPosts(
      limit,
      undefined,
      languageIdsFromAcceptLanguage(acceptLanguage),
      offset,
    );
    return { posts, hasMore: posts.length === limit, languages: undefined, needsLanguagePrompt: false };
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
