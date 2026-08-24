import Link from "next/link";
import { Suspense } from "react";
import { FeedGrid } from "@/components/feed/feed-grid";
import { Sidebar } from "@/components/layout/sidebar";
import { Navbar } from "@/components/navigation/navbar";
import { PencilIcon } from "@/components/ui/icons";
import { HomeFeedSkeleton } from "@/components/ui/mobile-page-skeleton";
import { getRecentPublishedPosts } from "@/server/post-preview";

// Without this, `next build` tries to statically prerender `/` at build
// time — where there's no database to reach — since Kysely calls aren't one
// of the `fetch`/`cookies`/`headers` APIs Next's static-analysis recognizes
// as "this page needs a request". Forces real per-request rendering instead,
// which is what a feed that changes as people publish actually needs anyway.
export const dynamic = "force-dynamic";

async function HomeFeed() {
  const posts = await getRecentPublishedPosts();

  return (
    <>
      {posts.length > 0 ? (
        <FeedGrid posts={posts} />
      ) : (
        <div className="flex flex-col items-center gap-4 py-24 text-center">
          <p className="text-lg font-semibold text-text">No articles published yet</p>
          <p className="max-w-sm text-sm text-text-muted">
            Be the first to publish something on bookween.
          </p>
          <Link
            href="/write"
            className="btn-primary inline-flex h-10 items-center gap-1.5 rounded-pill px-4 text-[15px] font-semibold text-accent-contrast"
          >
            <PencilIcon className="size-3.5" aria-hidden="true" />
            <span>Write</span>
          </Link>
        </div>
      )}
    </>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />

      <div className="flex">
        <div className="sticky top-nav hidden h-[calc(100vh-var(--size-nav-height))] lg:block">
          <Sidebar />
        </div>

        <main className="min-w-0 flex-1 px-4 pb-10 pt-4 sm:px-6 lg:px-5 lg:py-[52px]">
          <Suspense fallback={<HomeFeedSkeleton />}>
            <HomeFeed />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
