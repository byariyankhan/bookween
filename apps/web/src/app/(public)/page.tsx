import Link from "next/link";
import { headers } from "next/headers";
import { Suspense } from "react";
import { FeedGrid } from "@/components/feed/feed-grid";
import { HomeFeedGrid } from "@/components/feed/home-feed-grid";
import { LanguagePromptBanner } from "@/components/feed/language-prompt-banner";
import { Sidebar } from "@/components/layout/sidebar";
import { Navbar } from "@/components/navigation/navbar";
import { PencilIcon } from "@/components/ui/icons";
import { HomeFeedSkeleton } from "@/components/ui/mobile-page-skeleton";
import { languageIdsFromAcceptLanguage } from "@/lib/languages";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getHomeFeed } from "@/server/home-feed";
import { getRecentPublishedPosts } from "@/server/post-preview";

// Without this, `next build` tries to statically prerender `/` at build
// time — where there's no database to reach — since Kysely calls aren't one
// of the `fetch`/`cookies`/`headers` APIs Next's static-analysis recognizes
// as "this page needs a request". Forces real per-request rendering instead,
// which is what a feed that changes as people publish actually needs anyway.
export const dynamic = "force-dynamic";

async function HomeFeed() {
  // The hard language filter (Reach Engine Phase A): a signed-in reader
  // with chosen languages only ever sees posts in those languages. A
  // reader who hasn't chosen yet sees everything plus a one-time prompt
  // (never a silent guess); guests see everything.
  const session = await auth.api.getSession({ headers: await headers() });
  let languages: string[] | undefined;
  let needsLanguagePrompt = false;
  if (session) {
    const profile = await db
      .selectFrom("profile")
      .select("languages")
      .where("userId", "=", session.user.id)
      .executeTakeFirst();
    if (profile && profile.languages.length > 0) {
      languages = profile.languages;
    } else {
      needsLanguagePrompt = true;
    }
  }

  // Signed-in readers get the personalized, no-repeat feed; guests get
  // trending — all languages, with the browser's Accept-Language as a
  // soft ranking boost only (a device locale is not a declaration of
  // what someone can read, so it never filters).
  const posts = session
    ? await getHomeFeed(session.user.id, languages)
    : await getRecentPublishedPosts(
        24,
        undefined,
        languageIdsFromAcceptLanguage((await headers()).get("accept-language")),
      );

  return (
    <>
      {needsLanguagePrompt && <LanguagePromptBanner />}
      {posts.length > 0 ? (
        session ? (
          <HomeFeedGrid posts={posts} />
        ) : (
          <FeedGrid posts={posts} />
        )
      ) : languages ? (
        <div className="flex flex-col items-center gap-4 py-24 text-center">
          <p className="text-lg font-semibold text-text">Nothing in your languages yet</p>
          <p className="max-w-sm text-sm text-text-muted">
            No articles have been published in the languages you read. You can
            add more languages any time.
          </p>
          <Link
            href="/onboarding/language"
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
            <PencilIcon className="size-3.5" aria-hidden="true" />
            <span>Write</span>
          </Link>
        </div>
      )}
    </>
  );
}

// 03.01 Home Feed — Desktop (890:2).
//
// What the frame settles: the feed is a **centred 1600px column**, three
// cards across, rather than the full-bleed grid this page used to be.
//
// What it does not: 890:2 draws no followed-writers sidebar, and the
// sidebar is **kept anyway**. The founder's call, 2026-08-28: the desktop
// navbar is the one that was already there and that is permanent — so the
// Following entry the section's own nav frames both draw cannot live in the
// bar. This sidebar's heading ("Writers you follow →") is then the only way
// into /following on a desktop; dropping it would leave a real page with no
// desktop entry point at all. Mobile reaches it from the bottom nav.
//
// So the layout is 03.02's: the rail, then the capped feed column beside
// it — which is a shape the founder did draw, on the frame next door.
export default function HomePage() {
  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />

      <div className="flex">
        <div className="sticky top-nav hidden h-[calc(100vh-var(--size-nav-height))] lg:block">
          <Sidebar />
        </div>

        <main className="w-full min-w-0 max-w-[1600px] flex-1 px-4 pb-10 pt-4 sm:px-6 lg:px-7 lg:py-[52px]">
          <Suspense fallback={<HomeFeedSkeleton />}>
            <HomeFeed />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
