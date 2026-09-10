import Link from "next/link";
import { headers } from "next/headers";
import { Suspense } from "react";
import { HomeFeedGrid } from "@/components/feed/home-feed-grid";
import { LanguagePromptBanner } from "@/components/feed/language-prompt-banner";
import { VisitorLanguageBar } from "@/components/feed/visitor-language-bar";
import { Sidebar } from "@/components/layout/sidebar";
import { Navbar } from "@/components/navigation/navbar";
import { PencilIcon } from "@/components/ui/icons";
import { HomeFeedSkeleton } from "@/components/ui/mobile-page-skeleton";
import { auth } from "@/server/auth";
import { getHomeFeedPage } from "@/server/home-feed";
import { visitorLanguagesForRequest } from "@/server/visitor-language";

// Without this, `next build` tries to statically prerender `/` at build
// time — where there's no database to reach — since Kysely calls aren't one
// of the `fetch`/`cookies`/`headers` APIs Next's static-analysis recognizes
// as "this page needs a request". Forces real per-request rendering instead,
// which is what a feed that changes as people publish actually needs anyway.
export const dynamic = "force-dynamic";

async function HomeFeed() {
  // One definition of the feed for this request — page one here, every
  // "Load more" through /api/feed/page — see getHomeFeedPage.
  const session = await auth.api.getSession({ headers: await headers() });
  // Only a signed-out visitor needs guessing about: a signed-in reader has
  // answered the question themselves.
  const { posts, hasMore, languages, needsLanguagePrompt, visitorLanguages, publishedLanguages } =
    await getHomeFeedPage({
      session,
      visitorLanguages: session ? null : await visitorLanguagesForRequest(),
    });

  return (
    <>
      {needsLanguagePrompt && <LanguagePromptBanner />}
      {!session && publishedLanguages && publishedLanguages.length > 1 && (
        <VisitorLanguageBar
          languages={visitorLanguages ?? null}
          published={publishedLanguages}
        />
      )}
      {posts.length > 0 ? (
        <HomeFeedGrid posts={posts} hasMore={hasMore} mode={session ? "personal" : "guest"} />
      ) : languages ? (
        <div className="flex flex-col items-center gap-4 py-24 text-center">
          <p className="text-lg font-semibold text-text">Nothing in your languages yet</p>
          <p className="max-w-sm text-sm text-text-muted">
            No articles have been published in the languages you read. You can
            add more languages any time.
          </p>
          {/* Not /onboarding/language: this reader HAS languages, which is
              precisely the state the gate bounces off that page to "/". */}
          <Link
            href="/settings/language"
            className="btn-primary inline-flex h-10 items-center rounded-pill px-4 text-[15px] font-semibold text-accent-contrast"
          >
            Update my languages
          </Link>
        </div>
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
            <PencilIcon className="size-[18px]" aria-hidden="true" />
            <span>Write</span>
          </Link>
        </div>
      )}
    </>
  );
}

// 03.01 Home Feed — Desktop (890:2), as the founder settled it on
// 2026-08-28 — which is **not** what the frame draws, and deliberately:
//
//   - The frame has no followed-writers sidebar. It stays. The desktop
//     navbar is permanent (his call) and so cannot carry a Following entry,
//     which makes this rail's "Writers you follow →" heading the only
//     desktop way into /following.
//   - The frame caps the feed at a centred 1600px column. It does not. The
//     cap left a wide screen with a large empty gutter beside the cards,
//     which is what he reported; the feed runs the full measure beside the
//     rail, as it did before.
//   - The frame draws three cards across. It draws four on a wide screen
//     (FEED_GRID_COLUMNS), for the same reason.
//
// So section 03's real surviving change is on the search screen, not here.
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
