import type { CSSProperties } from "react";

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

const DIM = "#22222a";
const BRIGHT = "#3a3a45";
const DIM_HI = "#2e2e38";
const BRIGHT_HI = "#484854";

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

// This stands in for ArticleCard while the feed loads, so it has to match
// ArticleCard's real measurements — same surface, same 16:9 thumbnail, same
// meta padding, same gaps. A skeleton that is close but not equal is worse
// than none: the card visibly jumps the moment the data lands.
function FeedCardSkeleton() {
  return (
    <article
      aria-label="Loading article"
      className="overflow-hidden rounded-card bg-card"
    >
      <Bone className="aspect-video w-full" />
      <div className="flex items-start gap-2.5 px-3 pb-3.5 pt-3">
        <Bone className="size-9 shrink-0 rounded-full" emphasis />
        <div className="min-w-0 flex-1">
          <Bone className="h-3.5 w-full rounded-[6px]" emphasis />
          <Bone className="mt-2 h-3 w-full max-w-[200px] rounded-[6px]" />
          <div className="mt-1 flex items-center gap-1.5">
            <Bone className="h-2.5 w-[52px] rounded-[6px]" />
            <span className="size-[3px] rounded-full" style={{ background: DIM }} />
            <Bone className="h-2.5 w-9 rounded-[6px]" />
            <span className="size-[3px] rounded-full" style={{ background: DIM }} />
            <Bone className="h-2.5 w-7 rounded-[6px]" />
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
export function HomeFeedSkeleton() {
  return (
    <>
      <div className="space-y-3 md:hidden">
        {Array.from({ length: 3 }, (_, index) => (
          <FeedCardSkeleton key={index} />
        ))}
      </div>
      <div className="hidden grid-cols-2 gap-5 md:grid xl:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="overflow-hidden rounded-card border border-border bg-surface">
            <Bone className="aspect-video w-full" />
            <div className="flex items-start gap-3 p-4">
              <Bone className="size-9 shrink-0 rounded-full" emphasis />
              <div className="min-w-0 flex-1">
                <Bone className="h-3.5 w-[85%] rounded-[6px]" emphasis />
                <Bone className="mt-2 h-3 w-[55%] rounded-[6px]" />
                <Bone className="mt-3 h-2.5 w-[70%] rounded-[6px]" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/* -------------------------------- article ------------------------------- */

export function MobileArticleSkeleton() {
  return (
    <>
      <div className="mobile-page-no-nav-offset flex min-h-screen flex-col bg-canvas md:hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-chrome px-4">
          <Bone className="size-3.5 rounded-[2px]" />
          <div className="flex items-center gap-3">
            <Bone className="size-6 rounded-full" />
            <Bone className="size-6 rounded-full" />
          </div>
        </header>

        <main className="flex-1 space-y-4 p-4 pb-20">
          <div className="space-y-2">
            <Bone className="h-5 w-full rounded" emphasis />
            <Bone className="h-5 w-full rounded" emphasis />
            <Bone className="h-5 w-[180px] rounded" emphasis />
          </div>

          <div className="flex items-center gap-3">
            <div aria-hidden="true" className="size-10 shrink-0 rounded-full bg-accent/70" />
            <div>
              <Bone className="h-3 w-[120px] rounded-[6px]" emphasis />
              <Bone className="mt-1.5 h-2.5 w-20 rounded-[6px]" />
            </div>
          </div>

          <div className="h-px bg-border" aria-hidden="true" />

          <div className="h-[180px] rounded-[8px] border border-border bg-surface" aria-hidden="true" />

          <div className="space-y-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Bone key={index} className="h-3 w-full rounded-[6px]" />
            ))}
            <Bone className="h-3 w-[260px] max-w-full rounded-[6px]" />
          </div>
          <div className="space-y-2">
            <Bone className="h-3 w-full rounded-[6px]" />
            <Bone className="h-3 w-full rounded-[6px]" />
            <Bone className="h-3 w-[180px] rounded-[6px]" />
          </div>
        </main>

        <div className="fixed inset-x-0 bottom-0 flex items-center justify-between border-t border-border bg-chrome px-4 py-3">
          <div className="flex gap-2">
            <div className="h-8 w-20 rounded-pill border border-border bg-surface" aria-hidden="true" />
            <div className="h-8 w-20 rounded-pill border border-border bg-surface" aria-hidden="true" />
          </div>
          <Bone className="size-8 rounded-full" />
        </div>
      </div>
      <DesktopRouteSkeleton />
    </>
  );
}

/* -------------------------------- profile ------------------------------- */

// Bottom-tab-bar skeleton per the frames: a circle and a label bar per
// tab, with the active tab's pair in the bright shade (home-feed's frame
// marks the first tab active, profile's the last).
function BottomTabBarSkeleton({ activeIndex }: { activeIndex: number }) {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 bottom-0 h-[84px] border-t border-border bg-chrome pb-5"
    >
      <div className="flex h-16 items-center justify-between px-3">
        {Array.from({ length: 5 }, (_, index) => {
          const isActive = index === activeIndex;
          return (
            <div key={index} className="flex h-14 flex-1 flex-col items-center justify-center gap-1.5">
              <Bone className="size-5 rounded-full" emphasis={isActive} />
              <Bone className="h-2 w-7 rounded-[4px]" emphasis={isActive} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MobileProfileSkeleton() {
  return (
    <>
      <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-[100px] md:hidden">
        <header className="flex h-14 items-center justify-between border-b border-border bg-chrome px-4">
          <div className="flex items-center gap-2">
            <Bone className="size-3.5 rounded-[2px]" />
            <Bone className="h-3.5 w-[100px] rounded-[6px]" emphasis />
          </div>
          <Bone className="size-6 rounded-full" />
        </header>

        <main className="space-y-4 p-4">
          <div className="flex items-center gap-4">
            <div
              aria-hidden="true"
              className="size-16 shrink-0 rounded-full border-2 border-accent/60"
              style={boneStyle(false)}
            />
            <div className="min-w-0 flex-1">
              <Bone className="h-4 w-[150px] rounded-[6px]" emphasis />
              <Bone className="mt-1.5 h-3 w-[100px] rounded-[6px]" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Bone className="h-2.5 w-full rounded-[6px]" />
            <Bone className="h-2.5 w-[240px] max-w-full rounded-[6px]" />
          </div>

          <div className="flex gap-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="flex flex-1 flex-col items-center gap-1.5 rounded-[8px] border border-border bg-surface p-3"
              >
                <Bone className="h-4 w-[30px] rounded-[6px]" emphasis />
                <Bone className="h-2.5 w-[50px] rounded-[6px]" />
              </div>
            ))}
          </div>

          <div>
            <div className="flex items-start justify-between px-2">
              <Bone className="h-3.5 w-[60px] rounded-[6px]" emphasis />
              <Bone className="h-3.5 w-[60px] rounded-[6px]" />
              <Bone className="h-3.5 w-[60px] rounded-[6px]" />
            </div>
            <div className="mt-2 h-px bg-border" aria-hidden="true" />
          </div>

          <div className="flex items-center gap-3 rounded-[8px] border border-border bg-surface p-2.5">
            <Bone className="size-[50px] shrink-0 rounded-[6px]" />
            <div className="min-w-0 flex-1">
              <Bone className="h-3 w-full rounded-[6px]" emphasis />
              <Bone className="mt-1.5 h-2.5 w-[120px] rounded-[6px]" />
            </div>
          </div>
        </main>

        <BottomTabBarSkeleton activeIndex={4} />
      </div>
      <DesktopRouteSkeleton />
    </>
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
          <Bone className="h-9 w-[76%] rounded-[6px]" emphasis />
          <Bone className="mt-4 h-5 w-[58%] rounded-[6px]" />
          <div className="mt-6 flex items-center gap-3">
            <Bone className="size-11 rounded-full" emphasis />
            <div>
              <Bone className="h-4 w-36 rounded-[6px]" emphasis />
              <Bone className="mt-2 h-3 w-24 rounded-[6px]" />
            </div>
          </div>
          <div className="mt-8 aspect-video w-full rounded-card border border-border bg-surface" aria-hidden="true" />
          <div className="mt-6 space-y-2.5">
            {Array.from({ length: 5 }, (_, index) => (
              <Bone key={index} className="h-3 w-full rounded-[6px]" />
            ))}
            <Bone className="h-3 w-[60%] rounded-[6px]" />
          </div>
        </div>
        <div>
          <Bone className="h-5 w-32 rounded-[6px]" emphasis />
          <div className="mt-4 space-y-4">
            <div className="h-32 w-full rounded-card border border-border bg-surface" aria-hidden="true" />
            <div className="h-32 w-full rounded-card border border-border bg-surface" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
