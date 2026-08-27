// Series rules that BOTH the client screens and the server need. They
// live here, with no `db` import anywhere in the chain, because a client
// component importing them from `server/series.ts` drags `pg` into the
// browser bundle and the build fails on `net`/`tls`/`dns` — this project
// has hit that exact wall once already.
export type SeriesVisibility = "public" | "private";

export const MAX_SCREEN_TITLE_LENGTH = 100;
export const MAX_SCREEN_DESCRIPTION_LENGTH = 500;
export const MAX_SCREEN_PER_WRITER = 50;
export const MAX_ARTICLES_PER_SERIES = 100;

export function isSeriesVisibility(value: unknown): value is SeriesVisibility {
  return value === "public" || value === "private";
}
