import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { SeriesForm } from "@/components/series/series-form";
import { SeriesShell } from "@/components/series/series-shell";
import { auth } from "@/server/auth";
import { getOwnedSeries, getSeriesArticles } from "@/server/series";

export const metadata: Metadata = {
  title: "Edit Series",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f-]{36}$/i;

// 06.17 Edit Series.
export default async function EditSeriesPage({ params }: PageProps<"/series/[id]/edit">) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const series = await getOwnedSeries(id, session.user.id);
  if (!series) notFound();

  const articles = await getSeriesArticles(id);

  return (
    <SeriesShell title="Edit Series" fallbackHref={`/series/${id}/manage`}>
      <SeriesForm
        mode={{ kind: "edit", seriesId: series.id, articleCount: articles.length }}
        initialTitle={series.title}
        initialDescription={series.description ?? ""}
        initialVisibility={series.visibility}
      />
    </SeriesShell>
  );
}
