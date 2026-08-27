import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  SERIES_CARD,
  SERIES_PRIMARY,
  SERIES_ROW,
  SERIES_ROW_LABEL,
  SERIES_ROW_VALUE,
  SERIES_SECONDARY,
  SeriesShell,
} from "@/components/series/series-shell";
import { auth } from "@/server/auth";
import { getOwnedSeries, getSeriesArticles } from "@/server/series";

export const metadata: Metadata = {
  title: "Series",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f-]{36}$/i;

// 06.15 Series Detail — the WRITER's view of one series: the reading
// order as it stands, drafts included, with the two things they can do to
// it. The public /series/{id} page is a different screen for a different
// person and lists published episodes only.
export default async function SeriesDetailPage({ params }: PageProps<"/series/[id]/manage">) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  // getOwnedSeries is anchored to the caller, so a series that isn't
  // theirs is indistinguishable from one that does not exist.
  const series = await getOwnedSeries(id, session.user.id);
  if (!series) notFound();

  const articles = await getSeriesArticles(id);

  return (
    <SeriesShell
      title={series.title}
      subtitle={`${articles.length} ${articles.length === 1 ? "article" : "articles"} · ${
        series.visibility === "public" ? "Public series" : "Private series"
      }`}
      fallbackHref="/series"
    >
      {series.description && (
        <p className="text-[13px] leading-5 text-text-secondary">{series.description}</p>
      )}

      <div className={SERIES_CARD}>
        {articles.length === 0 ? (
          <p className="py-2 text-[13px] leading-5 text-text-muted">
            Nothing in this series yet. Add your own articles and set the order readers follow.
          </p>
        ) : (
          articles.map((article, index) => (
            <div key={article.id} className={SERIES_ROW}>
              <span className={`${SERIES_ROW_LABEL} min-w-0 truncate`}>
                {index + 1}. {article.title}
              </span>
              <span className={`${SERIES_ROW_VALUE} shrink-0`}>
                {article.isPublished ? "Published" : "Draft"}
              </span>
            </div>
          ))
        )}
        <Link href={`/series/${series.id}/articles`} className={`${SERIES_SECONDARY} mt-1`}>
          Manage articles
        </Link>
      </div>

      <Link href={`/series/${series.id}/edit`} className={SERIES_PRIMARY}>
        Edit series
      </Link>
    </SeriesShell>
  );
}
