import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ManageSeriesArticles } from "@/components/series/manage-series-articles";
import { SeriesShell } from "@/components/series/series-shell";
import { auth } from "@/server/auth";
import { getAddableArticles, getOwnedSeries, getSeriesArticles } from "@/server/series";

export const metadata: Metadata = {
  title: "Manage Articles",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f-]{36}$/i;

// 06.18 Manage Series Articles.
export default async function ManageSeriesArticlesPage({
  params,
}: PageProps<"/series/[id]/articles">) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const series = await getOwnedSeries(id, session.user.id);
  if (!series) notFound();

  const [articles, addable] = await Promise.all([
    getSeriesArticles(id),
    getAddableArticles(session.user.id, id),
  ]);

  return (
    <SeriesShell
      title="Manage Articles"
      subtitle="Use the controls to change the reading order."
      fallbackHref={`/series/${id}/manage`}
    >
      <ManageSeriesArticles seriesId={series.id} initialArticles={articles} addable={addable} />
    </SeriesShell>
  );
}
