import { db } from "@/server/db/client";
import type { SeriesVisibility } from "@/lib/series";

// Re-exported so server-side callers keep one import for the whole
// concept; the client screens import them straight from `@/lib/series`.
export {
  isSeriesVisibility,
  MAX_ARTICLES_PER_SERIES,
  MAX_SERIES_DESCRIPTION_LENGTH,
  MAX_SERIES_PER_WRITER,
  MAX_SERIES_TITLE_LENGTH,
} from "@/lib/series";
export type { SeriesVisibility } from "@/lib/series";

export type SeriesOption = { id: string; title: string };

export type SeriesSummary = {
  id: string;
  title: string;
  // Published posts only — a draft sitting in a series isn't public yet.
  articleCount: number;
  // The newest published article's cover, as the playlist thumbnail.
  coverImageUrl: string | null;
  visibility: SeriesVisibility;
};

// 06.14's rows. `articleCount` here counts EVERYTHING in the series,
// drafts included — this is the writer's own shelf, and a series whose
// only two pieces are drafts saying "0 articles" would read as empty
// when it isn't. Public surfaces keep counting published only.
export type SeriesLibraryItem = {
  id: string;
  title: string;
  // 950:128's shelf card is 230 tall and has room for the series' own
  // one-line description; the phone's row does not and doesn't show it.
  description: string | null;
  articleCount: number;
  visibility: SeriesVisibility;
  updatedAt: Date;
};

export type OwnedSeries = {
  id: string;
  title: string;
  description: string | null;
  visibility: SeriesVisibility;
  updatedAt: Date;
};

// One article as the series screens list it (06.15, 06.18).
export type SeriesArticle = {
  id: string;
  title: string;
  slug: string | null;
  isPublished: boolean;
};

// The writer's existing series for the editor's picker (drafts included in
// none of the counts here — this is just id + title, newest first so the
// series being actively written lands on top).
export async function getSeriesOptionsForUser(userId: string): Promise<SeriesOption[]> {
  return db
    .selectFrom("series")
    .select(["id", "title"])
    .where("userId", "=", userId)
    .orderBy("createdAt", "desc")
    .execute();
}

// The profile Series tab's playlist cards: every series the writer has,
// with its live published-article count and a thumbnail borrowed from the
// newest published article's cover. Oldest series first — the order the
// writer built their catalog.
//
// `includePrivate` is the owner's own view. A private series (0062) is the
// writer's shelf, so a visitor never sees the card at all.
export async function getSeriesSummariesForUser(
  userId: string,
  { includePrivate = false }: { includePrivate?: boolean } = {},
): Promise<SeriesSummary[]> {
  let query = db
    .selectFrom("series")
    .select((eb) => [
      "series.id",
      "series.title",
      "series.visibility",
      eb
        .selectFrom("post")
        .select(eb.fn.countAll<string>().as("count"))
        .whereRef("post.seriesId", "=", "series.id")
        .where("post.publishedAt", "is not", null)
        .as("articleCount"),
      eb
        .selectFrom("post")
        .select("post.coverImageUrl")
        .whereRef("post.seriesId", "=", "series.id")
        .where("post.publishedAt", "is not", null)
        .where("post.coverImageUrl", "is not", null)
        .orderBy("post.publishedAt", "desc")
        .limit(1)
        .as("coverImageUrl"),
    ])
    .where("series.userId", "=", userId)
    .orderBy("series.createdAt", "asc");

  if (!includePrivate) {
    query = query.where("series.visibility", "=", "public");
  }

  const rows = await query.execute();

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    articleCount: Number(row.articleCount ?? 0),
    coverImageUrl: row.coverImageUrl ?? null,
    visibility: row.visibility,
  }));
}

// 06.14 Series Library — the writer's own list, newest activity first.
export async function getSeriesLibraryForUser(userId: string): Promise<SeriesLibraryItem[]> {
  const rows = await db
    .selectFrom("series")
    .select((eb) => [
      "series.id",
      "series.title",
      "series.description",
      "series.visibility",
      "series.updatedAt",
      eb
        .selectFrom("post")
        .select(eb.fn.countAll<string>().as("count"))
        .whereRef("post.seriesId", "=", "series.id")
        .as("articleCount"),
    ])
    .where("series.userId", "=", userId)
    .orderBy("series.updatedAt", "desc")
    .execute();

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    articleCount: Number(row.articleCount ?? 0),
    visibility: row.visibility,
    updatedAt: new Date(row.updatedAt),
  }));
}

// The series behind 06.15/06.17/06.18 — null unless the caller owns it,
// so every one of those screens gets its ownership check for free.
export async function getOwnedSeries(
  seriesId: string,
  userId: string,
): Promise<OwnedSeries | null> {
  const row = await db
    .selectFrom("series")
    .select(["id", "title", "description", "visibility", "updatedAt"])
    .where("id", "=", seriesId)
    .where("userId", "=", userId)
    .executeTakeFirst();
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    visibility: row.visibility,
    updatedAt: new Date(row.updatedAt),
  };
}

// Everything in the series, drafts included, in the reading order the
// writer saved (06.18). Unordered series fall back to publish order —
// which is what the public page has always done — so a series nobody has
// reordered reads exactly as it did before 0062.
export async function getSeriesArticles(seriesId: string): Promise<SeriesArticle[]> {
  const rows = await db
    .selectFrom("post")
    .select(["id", "title", "slug", "publishedAt", "seriesPosition", "createdAt"])
    .where("seriesId", "=", seriesId)
    .orderBy("seriesPosition", (ob) => ob.asc().nullsLast())
    .orderBy("publishedAt", (ob) => ob.asc().nullsLast())
    .orderBy("createdAt", "asc")
    .execute();

  return rows.map((row) => ({
    id: row.id,
    title: row.title?.trim() ? row.title : "Untitled draft",
    slug: row.slug,
    isPublished: row.publishedAt != null,
  }));
}

// The writer's articles that could be added to a series (06.16's "Initial
// articles" and 06.18's "Add articles") — their own posts, published or
// draft, not already in another series.
export async function getAddableArticles(
  userId: string,
  seriesId: string | null,
): Promise<SeriesArticle[]> {
  let query = db
    .selectFrom("post")
    .select(["id", "title", "slug", "publishedAt"])
    .where("authorId", "=", userId);

  query = seriesId
    ? query.where((eb) => eb.or([eb("seriesId", "is", null), eb("seriesId", "=", seriesId)]))
    : query.where("seriesId", "is", null);

  const rows = await query.orderBy("updatedAt", "desc").limit(200).execute();

  return rows.map((row) => ({
    id: row.id,
    title: row.title?.trim() ? row.title : "Untitled draft",
    slug: row.slug,
    isPublished: row.publishedAt != null,
  }));
}

// The public series page's header data; null for an unknown id. Private
// series (0062) resolve only for their own writer.
export async function getSeriesHeader(seriesId: string, viewerId: string | null = null) {
  const row = await db
    .selectFrom("series")
    .innerJoin("user", "user.id", "series.userId")
    .leftJoin("profile", "profile.userId", "series.userId")
    .select([
      "series.id",
      "series.title",
      "series.description",
      "series.visibility",
      "series.userId",
      "user.name as authorName",
      "profile.code as authorCode",
    ])
    .where("series.id", "=", seriesId)
    .executeTakeFirst();

  if (!row) return null;
  if (row.visibility === "private" && row.userId !== viewerId) return null;
  return row;
}
