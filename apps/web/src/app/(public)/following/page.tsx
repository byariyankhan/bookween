import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FeedGrid } from "@/components/feed/feed-grid";
import { FollowedWritersStrip } from "@/components/feed/followed-writers-strip";
import { Sidebar } from "@/components/layout/sidebar";
import { Navbar } from "@/components/navigation/navbar";
import { auth } from "@/server/auth";
import { getFollowedWritersPosts } from "@/server/post-preview";

export const metadata: Metadata = {
  title: "Following",
  description: "Writers you follow on bookween.",
};
export const dynamic = "force-dynamic";

// One page for both breakpoints, per the Figma desktop-following-feed frame
// (269:456) and its mobile counterpart. It replaced a page that rendered a
// whole second `MobileFollowingFeed` component beside itself, which had
// three problems worth naming:
//
//   - It fetched the articles again from /api/following/feed on the client,
//     although this server component had already loaded them for the
//     desktop tree. A phone paid for the same query twice.
//   - Its own "desktop" branch — "Open this page on mobile to browse your
//     following feed" — sat inside a `md:hidden` root, so it could never
//     render at any width. Dead, and wrong if it ever had.
//   - The two trees carried different empty-state wording for the same
//     situation.
//
// Deliberately chronological and unfiltered: Following is the reader's own
// explicit choice, so the Reach Engine's personalization and no-repeat
// rules — which apply to suggestion surfaces — stay out of it.
export default async function FollowingPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const posts = await getFollowedWritersPosts(session.user.id);

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar activeItem="following" />
      <div className="flex">
        {/* At lg the followed writers are the sidebar; below that they are
            the avatar strip inside the column. */}
        <div className="sticky top-nav hidden h-[calc(100vh-var(--size-nav-height))] lg:block">
          <Sidebar />
        </div>

        <main className="min-w-0 flex-1 pb-20 lg:px-7 lg:py-[52px]">
          <FollowedWritersStrip />

          <section aria-labelledby="following-feed-title" className="mt-6 px-4 lg:mt-0 lg:px-0">
            <h2
              id="following-feed-title"
              className="text-[11px] font-bold uppercase leading-4 tracking-[1px] text-text-muted lg:sr-only"
            >
              Latest from your writers
            </h2>

            <div className="mt-4 lg:mt-0">
              {posts.length > 0 ? (
                <FeedGrid posts={posts} />
              ) : (
                <div className="flex flex-col items-center gap-4 py-16 text-center lg:py-24">
                  <p className="text-lg font-semibold text-text">Nothing here yet</p>
                  <p className="max-w-sm text-sm text-text-muted">
                    Articles from writers you follow will show up here. Find writers to follow in
                    search.
                  </p>
                  <Link
                    href="/search"
                    className="btn-primary inline-flex h-10 items-center rounded-pill px-4 text-[15px] font-semibold text-accent-contrast"
                  >
                    Find writers
                  </Link>
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
