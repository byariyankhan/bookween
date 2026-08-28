import type { CSSProperties } from "react";
import {
  CARD_AVATAR,
  CARD_META_PADDING,
  CARD_THUMB,
  CARD_TITLE_HEIGHT,
  FEED_GRID_COLUMNS,
} from "@/components/feed/post-card";

// Loading skeletons for the three streamed/route-loading surfaces, built
// from the Figma frames mobile-skeleton-home-feed (341:12),
// mobile-skeleton-article (341:69), and mobile-skeleton-profile (341:105).
//
// Two bone shades, dim and bright, each with its own shimmer highlight.
//
// They used to be the frames' blue-tinted slate (#1E293B / #334155), drawn
// when the whole dark ramp was blue-tinted. The palette moved to neutral
// near-black in the 01 pass — canvas #060608, border #24242b — and these
// did not follow, so every skeleton in the app shimmered blue-grey on a
// neutral page. These are the same lightness steps with the tint removed,
// sitting in the same family as the real tokens (R=G, a hair more blue).
//
// Each bone carries its own animated gradient built from its shade
// (reusing the `shimmer` keyframes in globals.css); a plain inline
// `background` on top of the `.skeleton` class would silently replace the
// animated gradient with a static fill, which is the bug an earlier
// implementation had — its bones never actually shimmered.

// Lifted with the rest of the ladder (the canvas went from L* 2.8 to 7.4):
// a bone has to stay clearly above the ground it sits on, and these are
// literal hexes rather than tokens because a shimmer needs a gradient, not
// a fill. DIM is +8.1 L* over the canvas, BRIGHT +17.4 — pulled down
// with the surfaces when the stack above the canvas was compressed.
const DIM = "#26262e";
const BRIGHT = "#3a3a45";
const DIM_HI = "#303039";
const BRIGHT_HI = "#464652";

function boneStyle(emphasis: boolean): CSSProperties {
  const base = emphasis ? BRIGHT : DIM;
  const highlight = emphasis ? BRIGHT_HI : DIM_HI;
  return {
    background: `linear-gradient(90deg, ${base} 25%, ${highlight} 50%, ${base} 75%)`,
    backgroundSize: "200% 100%",
    animation: "shimmer 1500ms ease-in-out infinite",
  };
}

function Bone({ className, emphasis = false }: { className: string; emphasis?: boolean }) {
  return <div aria-hidden="true" className={className} style={boneStyle(emphasis)} />;
}

/* ------------------------------- home feed ------------------------------ */

// 13.01 Home Feed Skeleton (341:12).
//
// It stands in for ArticleCard while the feed loads, so it is built from
// ArticleCard's OWN measurements — imported, not copied. It used to copy
// them, and had drifted: the real meta block is 104px tall (a 40px
// two-line title, an 18px author line, a 20px stats row, 26px of padding)
// and the skeleton drew 74px, so every card jumped 30px the moment the
// data landed. The desktop half had drifted further still — a bordered
// `bg-surface` box against a real card that is borderless `bg-card`.
function FeedCardSkeleton() {
  return (
    <article aria-label="Loading article" className="overflow-hidden rounded-card bg-card">
      <Bone className={`${CARD_THUMB} w-full`} />
      <div className={`flex items-start gap-2.5 ${CARD_META_PADDING}`}>
        <Bone className={`${CARD_AVATAR} shrink-0 rounded-full`} emphasis />
        <div className="min-w-0 flex-1">
          {/* The title's two reserved lines, drawn as two bones inside the
              same 40px the real h2 always occupies. */}
          <div className={`${CARD_TITLE_HEIGHT} flex flex-col justify-start gap-1.5`}>
            <Bone className="h-3.5 w-full rounded-xs" emphasis />
            <Bone className="h-3.5 w-[70%] rounded-xs" emphasis />
          </div>
          <div className="mt-0.5 flex h-4 items-center">
            <Bone className="h-3 w-[120px] rounded-xs" />
          </div>
          <div className="mt-1 flex h-4 items-center gap-3">
            <Bone className="h-2.5 w-9 rounded-xs" />
            <Bone className="h-2.5 w-7 rounded-xs" />
            <Bone className="h-2.5 w-7 rounded-xs" />
            <Bone className="h-2.5 w-[52px] rounded-xs" />
          </div>
        </div>
      </div>
    </article>
  );
}

// The home page keeps its real Navbar (and mobile bottom nav) visible
// while the feed streams in — this fallback only ever fills the feed
// column, so no skeleton chrome here (matching how the page is wired, not
// the full standalone frame).
//
// One card, one grid: the same component at every width, breaking at the
// same points FeedGrid does, because it stands in for FeedGrid.
export function HomeFeedSkeleton() {
  return (
    <div className={`grid w-full gap-3 sm:gap-5 ${FEED_GRID_COLUMNS}`}>
      {Array.from({ length: 8 }, (_, index) => (
        <FeedCardSkeleton key={index} />
      ))}
    </div>
  );
}

/* -------------------------------- article ------------------------------- */

export function MobileArticleSkeleton() {
  return (
    <>
      <div className="mobile-page-no-nav-offset flex min-h-screen flex-col bg-canvas md:hidden">
        {/* The real header is a 20px back chevron and the two 20px
            toolbar glyphs in their 36px buttons — not a 14px square and
            two 24px circles. */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-chrome px-4">
          <Bone className="size-5 rounded-xs" />
          <div className="flex items-center gap-1">
            <div className="flex size-9 items-center justify-center">
              <Bone className="size-5 rounded-xs" />
            </div>
            <div className="flex size-9 items-center justify-center">
              <Bone className="size-5 rounded-xs" />
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 pb-20 pt-7">
          {/* The real h1 is text-[20px] with leading-9 — 36px per line, not
              20. Three bones inside three 36px rows, so the byline below
              starts where it really will. */}
          <div className="flex flex-col">
            {["w-full", "w-full", "w-[180px]"].map((width, index) => (
              <div key={index} className="flex h-9 items-center">
                <Bone className={`h-5 ${width} rounded`} emphasis />
              </div>
            ))}
          </div>

          {/* mt-6 + pb-6 + the border, exactly as the real byline row. */}
          <div className="mt-6 flex items-center gap-3 border-b border-border pb-6">
            <Bone className="size-10 shrink-0 rounded-full" emphasis />
            <div className="min-w-0 flex-1">
              <Bone className="h-3.5 w-[120px] rounded-xs" emphasis />
              <Bone className="mt-1.5 h-2.5 w-20 rounded-xs" />
            </div>
          </div>

          {/* The cover is aspect-[1.78] rounded-card on the real page — a
              fixed 180px box was ~30px short at phone widths, so the body
              shifted up the moment the image loaded. */}
          <Bone className="mt-6 aspect-[1.78] w-full rounded-card" />

          {/* The body is text-[16px] leading-7, so each line occupies 28px
              — bones on a tighter rhythm would let the paragraphs re-flow
              downward the moment the real text arrives. */}
          <div className="mt-5 space-y-6">
            {[
              ["w-full", "w-full", "w-full", "w-full", "w-[72%]"],
              ["w-full", "w-full", "w-[54%]"],
            ].map((paragraph, paragraphIndex) => (
              <div key={paragraphIndex}>
                {paragraph.map((width, index) => (
                  <div key={index} className="flex h-7 items-center">
                    <Bone className={`h-3 ${width} rounded-xs`} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </main>

        {/* What is actually fixed to the bottom of a mobile article is the
            comment composer — a 32px avatar, a pill input and the send
            button — not the two action pills this used to draw. */}
        <div className="fixed inset-x-0 bottom-0 flex items-center gap-2 border-t border-border bg-chrome px-4 pb-3 pt-2.5">
          <Bone className="size-8 shrink-0 rounded-full" />
          <div className="h-8 min-w-0 flex-1 rounded-pill bg-surface" aria-hidden="true" />
          <Bone className="size-8 shrink-0 rounded-full" />
        </div>
      </div>
      <DesktopRouteSkeleton />
    </>
  );
}

/* -------------------------------- profile ------------------------------- */

// Bottom-tab-bar skeleton, built to MobileBottomNav's own measurements:
// an 84px bar (a 64px row over the 20px safe-area strip), a 21px glyph and
// a 10px label per tab, with the active tab's pair in the bright shade
// (profile's frame marks the last tab active).
function BottomTabBarSkeleton({ activeIndex }: { activeIndex: number }) {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 bottom-0 h-[84px] border-t border-border/70 bg-chrome"
    >
      <div className="flex h-16 items-center justify-between px-3">
        {Array.from({ length: 5 }, (_, index) => {
          const isActive = index === activeIndex;
          return (
            <div key={index} className="flex h-full flex-1 flex-col items-center justify-center gap-1 py-2">
              <Bone className="size-[21px] rounded-xs" emphasis={isActive} />
              <Bone className="h-2.5 w-8 rounded-xs" emphasis={isActive} />
            </div>
          );
        })}
      </div>
      <div className="h-5" aria-hidden="true" />
    </div>
  );
}

// 13.03 Profile Skeleton (341:105).
//
// `/id/[code]` serves two screens — ReaderProfile and WriterProfile — and a
// route-level loading file cannot know which one is coming. Everything
// down to the bio is identical in both, so that part is drawn to the real
// measurements: the 56px header, the 80px avatar on its own line, the 22px
// name, the 13px place/activity row, the two-line bio. Below the bio the
// two diverge, and this follows the READER, because every account is a
// reader until staff approve it as a writer — so that is what a visitor
// most often waits for.
//
// It used to draw a screen that no longer exists: a 64px avatar beside a
// stats column, three bordered stat tiles, a three-tab switcher and a
// compact article row, none of which is in either profile today.
function ProfileIdentitySkeleton() {
  return (
    <>
      <div
        aria-hidden="true"
        className="size-20 rounded-full border-2 border-border md:size-[104px]"
        style={boneStyle(false)}
      />

      {/* Reserving the real line box for each of these, with a shorter bone
          inside it, is what keeps the page from shifting when the text
          lands — a bone the full height of its line reads as a heavier
          page than the one that replaces it. */}
      <div className="flex h-7 items-center md:h-9">
        <Bone className="h-5 w-[190px] rounded-xs md:h-6 md:w-[240px]" emphasis />
      </div>

      <div className="flex h-5 items-center gap-3">
        <Bone className="h-3 w-[130px] rounded-xs" />
        <span className="h-3 w-px bg-border" aria-hidden="true" />
        <Bone className="h-3 w-[86px] rounded-xs" />
      </div>

      <div className="md:max-w-[640px]">
        <div className="flex h-[21px] items-center">
          <Bone className="h-3 w-full rounded-xs" />
        </div>
        <div className="flex h-[21px] items-center">
          <Bone className="h-3 w-[62%] rounded-xs" />
        </div>
      </div>
    </>
  );
}

// The interests chips and the reading-activity card, drawn on the real
// components' own boxes: a 30px chip, and a card whose height comes from
// the same p-4 / pill / two 30px metric rows / divider / footer stack
// ReadingActivityCard builds.
function ReaderSectionsSkeleton() {
  return (
    <>
      <section className="mt-1.5">
        <div className="flex h-4 items-center">
          <Bone className="h-2.5 w-[72px] rounded-xs" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {["w-[86px]", "w-[64px]", "w-[104px]", "w-[72px]"].map((width) => (
            <Bone key={width} className={`h-[30px] rounded-card ${width}`} />
          ))}
        </div>
      </section>

      <section className="mt-1.5">
        <div className="flex h-4 items-center">
          <Bone className="h-2.5 w-[110px] rounded-xs" />
        </div>
        <div className="mt-3 rounded-card border border-border bg-card p-4 md:max-w-[560px]">
          <div className="flex items-stretch gap-4">
            <PeriodColumnSkeleton />
            <span className="w-px shrink-0 self-stretch bg-border" aria-hidden="true" />
            <PeriodColumnSkeleton />
          </div>
          <span className="mt-4 block h-px w-full bg-border" aria-hidden="true" />
          <div className="mt-3 flex h-4 items-center gap-2">
            <span className="size-1.5 shrink-0 rounded-full bg-border" aria-hidden="true" />
            <Bone className="h-2.5 w-[140px] rounded-xs" />
          </div>
        </div>
      </section>
    </>
  );
}

function PeriodColumnSkeleton() {
  return (
    <div className="min-w-0 flex-1">
      <Bone className="h-[23px] w-[84px] rounded-pill" />
      {[0, 1].map((index) => (
        <div key={index} className="mt-3 flex min-w-0 items-center gap-2.5">
          <Bone className="size-[30px] shrink-0 rounded-card" />
          <div className="min-w-0 flex-1">
            <div className="flex h-6 items-center">
              <Bone className="h-4 w-[58px] rounded-xs" emphasis />
            </div>
            <div className="flex h-4 items-center">
              <Bone className="h-2.5 w-[76px] rounded-xs" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function MobileProfileSkeleton() {
  return (
    <>
      <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-24 md:hidden">
        <header className="flex h-14 items-center border-b border-border bg-canvas px-5">
          <Bone className="size-6 rounded-xs" />
          <div className="ml-3 flex h-6 flex-1 items-center">
            <Bone className="h-4 w-[110px] rounded-xs" emphasis />
          </div>
          <Bone className="size-[22px] rounded-xs" />
        </header>

        <main className="flex flex-col gap-2.5 px-5 py-4">
          <ProfileIdentitySkeleton />
          <ReaderSectionsSkeleton />
        </main>

        <BottomTabBarSkeleton activeIndex={4} />
      </div>
      <DesktopProfileSkeleton />
    </>
  );
}

// The desktop profile is the same column at a wider measure under the site
// navbar (max-w-[900px], 104px avatar), not the article layout the shared
// desktop fill draws — so this route has its own.
function DesktopProfileSkeleton() {
  return (
    <div className="hidden min-h-screen bg-canvas md:block">
      <div className="h-[72px] border-b border-border bg-chrome" aria-hidden="true" />
      <div className="mx-auto flex w-full max-w-[900px] flex-col gap-4 px-6 pb-20 pt-8">
        <ProfileIdentitySkeleton />
        <ReaderSectionsSkeleton />
      </div>
    </div>
  );
}

/* -------------------------- shared desktop fill -------------------------- */

// loading.tsx renders at every viewport — desktop must not flash a blank
// page while the mobile frame's skeleton sits display:none.
function DesktopRouteSkeleton() {
  return (
    <div className="hidden min-h-screen bg-canvas md:block">
      <div className="h-[72px] border-b border-border bg-chrome" aria-hidden="true" />
      <div className="mx-auto grid max-w-[1120px] grid-cols-[minmax(0,1fr)_280px] gap-10 px-8 py-12">
        <div>
          <Bone className="h-9 w-[76%] rounded-xs" emphasis />
          <Bone className="mt-4 h-5 w-[58%] rounded-xs" />
          <div className="mt-6 flex items-center gap-3">
            <Bone className="size-11 rounded-full" emphasis />
            <div>
              <Bone className="h-4 w-36 rounded-xs" emphasis />
              <Bone className="mt-2 h-3 w-24 rounded-xs" />
            </div>
          </div>
          <div className="mt-8 aspect-video w-full rounded-card border border-border bg-surface" aria-hidden="true" />
          <div className="mt-6 space-y-2.5">
            {Array.from({ length: 5 }, (_, index) => (
              <Bone key={index} className="h-3 w-full rounded-xs" />
            ))}
            <Bone className="h-3 w-[60%] rounded-xs" />
          </div>
        </div>
        <div>
          <Bone className="h-5 w-32 rounded-xs" emphasis />
          <div className="mt-4 space-y-4">
            <div className="h-32 w-full rounded-card border border-border bg-surface" aria-hidden="true" />
            <div className="h-32 w-full rounded-card border border-border bg-surface" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
