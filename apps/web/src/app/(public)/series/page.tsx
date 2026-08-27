import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  SERIES_CARD,
  SERIES_PRIMARY,
  SERIES_ROW,
  SERIES_ROW_LABEL,
  SERIES_ROW_VALUE,
  SeriesShell,
} from "@/components/series/series-shell";
import { formatShortDate } from "@/lib/feed-format";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getSeriesLibraryForUser } from "@/server/series";

export const metadata: Metadata = {
  title: "Series",
  description: "Your article series on Bookween.",
};

export const dynamic = "force-dynamic";

// 06.14 Series Library — the writer's own shelf. Verified-writer gated
// like every other Write surface: a reader reaching this URL directly
// goes to the verification application, not to a page that can only ever
// be empty for them.
export default async function SeriesLibraryPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const profile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (!profile?.verifiedCategory) {
    redirect("/verify-author");
  }

  const series = await getSeriesLibraryForUser(session.user.id);

  return (
    <SeriesShell
      title="Series"
      subtitle="Organize related articles into reading collections."
      fallbackHref="/"
    >
      {series.length === 0 ? (
        <div className={SERIES_CARD}>
          <p className="text-base font-bold text-text">No series yet</p>
          <p className="text-xs leading-5 text-text-muted">
            A series is a reading order — a collection of your own articles readers can follow
            from the first piece to the last.
          </p>
        </div>
      ) : (
        series.map((item) => (
          <div key={item.id} className={SERIES_CARD}>
            <p className="text-base font-bold leading-tight text-text">{item.title}</p>
            <p className="text-xs text-text-muted">
              {item.articleCount} {item.articleCount === 1 ? "article" : "articles"}
              <span className="px-1">·</span>
              {item.visibility === "public" ? "Public" : "Private"}
            </p>
            <div className={SERIES_ROW}>
              <span className={SERIES_ROW_LABEL}>Last updated</span>
              <span className={SERIES_ROW_VALUE}>{formatShortDate(item.updatedAt)}</span>
            </div>
            <Link
              href={`/series/${item.id}/manage`}
              className={`${SERIES_ROW} rounded transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-accent`}
            >
              <span className={SERIES_ROW_LABEL}>Open series</span>
              <span className="text-xs text-accent">&rsaquo;</span>
            </Link>
          </div>
        ))
      )}

      <Link href="/series/new" className={SERIES_PRIMARY}>
        Create new series
      </Link>
    </SeriesShell>
  );
}
