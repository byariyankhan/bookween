import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ScreenShell } from "@/components/ui/screen-shell";
import {
  SCREEN_CARD,
  SCREEN_PRIMARY,
  SCREEN_ROW,
  SCREEN_ROW_LABEL,
  SCREEN_ROW_VALUE,
  SCREEN_SECONDARY,
} from "@/components/ui/screen-styles";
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
    <ScreenShell
      title={series.title}
      subtitle={`${articles.length} ${articles.length === 1 ? "article" : "articles"} · ${
        series.visibility === "public" ? "Public series" : "Private series"
      }`}
      fallbackHref="/series"
      desktop="page"
    >
      {series.description && (
        <p className="text-[13px] leading-5 text-text-secondary md:max-w-[680px]">
          {series.description}
        </p>
      )}

      {/* 950:170: the reading order runs 680 wide with the two actions in
          their own 260 column beside it. One tree — the grid collapses to
          the phone's stack below md. */}
      <div className="flex flex-col gap-3.5 md:grid md:grid-cols-[minmax(0,680px)_260px] md:items-start md:gap-x-10">
        <div className={`${SCREEN_CARD} md:p-5`}>
          {articles.length === 0 ? (
            <p className="py-2 text-[13px] leading-5 text-text-muted">
              Nothing in this series yet. Add your own articles and set the order readers follow.
            </p>
          ) : (
            articles.map((article, index) => (
              <div key={article.id} className={`${SCREEN_ROW} md:h-[62px] md:border-b md:border-border md:last:border-b-0`}>
                <span className={`${SCREEN_ROW_LABEL} min-w-0 truncate md:text-sm`}>
                  {index + 1}. {article.title}
                </span>
                <span className={`${SCREEN_ROW_VALUE} shrink-0 md:text-[13px]`}>
                  {article.isPublished ? "Published" : "Draft"}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-col gap-3.5 md:gap-4">
          <Link
            href={`/series/${series.id}/articles`}
            className={`${SCREEN_SECONDARY} md:h-[46px]`}
          >
            Manage articles
          </Link>
          <Link href={`/series/${series.id}/edit`} className={`${SCREEN_PRIMARY} md:h-[46px]`}>
            Edit series
          </Link>
        </div>
      </div>
    </ScreenShell>
  );
}
