import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MobileFollowingFeed } from "@/components/following/mobile-following-feed";
import { FeedGrid } from "@/components/feed/feed-grid";
import { Sidebar } from "@/components/layout/sidebar";
import { Navbar } from "@/components/navigation/navbar";
import { auth } from "@/server/auth";
import { getFollowedWritersPosts } from "@/server/post-preview";

export const metadata: Metadata = {
  title: "Following",
  description: "Writers you follow on bookween.",
};
export const dynamic = "force-dynamic";

// Desktop layout per the Figma desktop-following-feed frame (269:456):
// the standard navbar, the followed-writers sidebar on the left, and the
// followed writers' recent articles as the feed — the same shell the
// homepage uses, which is exactly what the frame shows. Deliberately
// chronological and unfiltered (the Following tab is the reader's own
// explicit choice — the Reach Engine's personalization/no-repeat rules
// apply to suggestion surfaces, never here). Mobile keeps its own
// dedicated view below md.
export default async function FollowingPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const posts = await getFollowedWritersPosts(session.user.id);

  return (
    <>
      <MobileFollowingFeed />

      <div className="hidden min-h-screen bg-canvas md:block">
        <Navbar />
        <div className="flex">
          <div className="sticky top-nav hidden h-[calc(100vh-var(--size-nav-height))] lg:block">
            <Sidebar />
          </div>
          <main className="min-w-0 flex-1 px-4 pb-10 pt-4 sm:px-6 lg:px-5 lg:py-[52px]">
            {posts.length > 0 ? (
              <FeedGrid posts={posts} />
            ) : (
              <div className="flex flex-col items-center gap-4 py-24 text-center">
                <p className="text-lg font-semibold text-text">Latest from your writers</p>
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
          </main>
        </div>
      </div>
    </>
  );
}
