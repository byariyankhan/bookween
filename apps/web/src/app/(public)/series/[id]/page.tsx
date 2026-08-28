import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/server/auth";
import { FeedGrid } from "@/components/feed/feed-grid";
import { Navbar } from "@/components/navigation/navbar";
import { getSeriesHeader } from "@/server/series";
import { getPublishedPostsInSeries } from "@/server/post-preview";

// The public series page — a writer's playlist of articles (0057),
// episodes oldest-first. Linked from the profile's Series tab cards.
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({
  params,
}: PageProps<"/series/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_RE.test(id)) return { title: "Series" };
  // A private series has no public metadata to give away either.
  const series = await getSeriesHeader(id);
  if (!series) return { title: "Series" };
  return {
    title: series.title,
    description: series.description ?? `A series by ${series.authorName} on Bookween.`,
  };
}

export default async function SeriesPage({ params }: PageProps<"/series/[id]">) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  // 0062: a private series resolves for its own writer and nobody else,
  // so this is the same 404 an unknown id gets.
  const session = await auth.api.getSession({ headers: await headers() });
  const series = await getSeriesHeader(id, session?.user.id ?? null);
  if (!series) notFound();

  const posts = await getPublishedPostsInSeries(id);

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="mx-auto w-full max-w-[1120px] px-4 pb-16 pt-6 md:px-8 md:pt-10">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">Series</p>
        <h1 className="mt-1 text-[24px] font-bold leading-snug text-text md:text-[32px]">
          {series.title}
        </h1>
        {series.description && (
          <p className="mt-2 max-w-[560px] text-sm leading-6 text-text-secondary">
            {series.description}
          </p>
        )}
        <p className="mt-2 text-sm text-text-muted">
          {series.authorCode ? (
            <Link
              href={`/id/${series.authorCode}`}
              className="font-semibold text-text transition-colors hover:text-accent"
            >
              {series.authorName}
            </Link>
          ) : (
            <span className="font-semibold text-text">{series.authorName}</span>
          )}
          <span className="px-1.5">·</span>
          {posts.length} {posts.length === 1 ? "article" : "articles"}
        </p>

        <div className="mt-8">
          {posts.length > 0 ? (
            <FeedGrid posts={posts} maxColumns={3} showAuthor={false} />
          ) : (
            <p className="py-12 text-center text-sm text-text-muted">
              No articles in this series yet.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
