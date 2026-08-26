import { db } from "@/server/db/client";

export const MAX_SERIES_TITLE_LENGTH = 100;
export const MAX_SERIES_PER_WRITER = 50;

export type SeriesOption = { id: string; title: string };

export type SeriesSummary = {
  id: string;
  title: string;
  // Published posts only — a draft sitting in a series isn't public yet.
  articleCount: number;
  // The newest published article's cover, as the playlist thumbnail.
  coverImageUrl: string | null;
};

// The writer's own series for the editor's picker (drafts included in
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
export async function getSeriesSummariesForUser(userId: string): Promise<SeriesSummary[]> {
  const rows = await db
    .selectFrom("series")
    .select((eb) => [
      "series.id",
      "series.title",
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
    .orderBy("series.createdAt", "asc")
    .execute();

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    articleCount: Number(row.articleCount ?? 0),
    coverImageUrl: row.coverImageUrl ?? null,
  }));
}

// The public series page's header data; null for an unknown id.
export async function getSeriesHeader(seriesId: string) {
  return (
    (await db
      .selectFrom("series")
      .innerJoin("user", "user.id", "series.userId")
      .leftJoin("profile", "profile.userId", "series.userId")
      .select([
        "series.id",
        "series.title",
        "series.userId",
        "user.name as authorName",
        "profile.code as authorCode",
      ])
      .where("series.id", "=", seriesId)
      .executeTakeFirst()) ?? null
  );
}
