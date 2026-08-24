import type { CSSProperties } from "react";
import { SkeletonBlock } from "@/components/ui/skeleton-block";

const dim: CSSProperties = { background: "#1E293B" };
const bright: CSSProperties = { background: "#334155" };

function Shape({ className, emphasis = false, style }: { className: string; emphasis?: boolean; style?: CSSProperties }) {
  return <SkeletonBlock className={className} style={{ ...(emphasis ? bright : dim), ...style }} />;
}

function MobileSkeletonHeader({ profile = false }: { profile?: boolean }) {
  return (
    <header className="flex h-14 items-center border-b border-border bg-chrome px-4">
      {profile ? (
        <>
          <Shape className="size-3.5 rounded-sm" />
          <Shape className="ml-2 h-3.5 w-25" emphasis />
          <Shape className="ml-auto size-6 rounded-full" />
        </>
      ) : (
        <>
          <Shape className="size-3.5 rounded-sm" />
          <div className="ml-auto flex items-center gap-3">
            <Shape className="size-6 rounded-full" />
            <Shape className="size-6 rounded-full" />
          </div>
        </>
      )}
    </header>
  );
}

function FeedCardSkeleton() {
  return (
    <article aria-label="Loading article" className="h-[205px] overflow-hidden rounded-xl border border-border bg-surface">
      <Shape className="h-[129px] w-full rounded-none" />
      <div className="relative h-[76px]">
        <Shape className="absolute left-3 top-5 size-9 rounded-full" emphasis />
        <div className="absolute left-[60px] right-3 top-3">
          <Shape className="h-3.5 w-full" emphasis />
          <Shape className="mt-2 h-3 w-[74%]" />
          <div className="mt-2 flex items-center gap-2">
            <Shape className="h-2.5 w-[60px]" />
            <span className="size-1 rounded-full bg-[#1E293B]" />
            <Shape className="h-2.5 w-10" />
            <span className="size-1 rounded-full bg-[#1E293B]" />
            <Shape className="h-2.5 w-7.5" />
          </div>
        </div>
      </div>
    </article>
  );
}

function MobileBottomNavSkeleton({ active = "home" }: { active?: "home" | "profile" }) {
  return (
    <div aria-hidden="true" className="fixed inset-x-0 bottom-0 z-20 h-[84px] border-t border-border bg-chrome md:hidden">
      <div className="flex h-full items-start justify-around pt-4">
        {Array.from({ length: 5 }, (_, index) => {
          const selected = active === "home" ? index === 0 : index === 4;
          return (
            <div key={index} className="flex w-14 flex-col items-center gap-1.5">
              <Shape className="size-5 rounded-full" emphasis={selected} />
              <Shape className="h-2 w-7" emphasis={selected} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DesktopFeedSkeleton() {
  return (
    <div className="hidden grid-cols-2 gap-5 md:grid xl:grid-cols-3 2xl:grid-cols-4">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-card bg-surface">
          <SkeletonBlock className="aspect-[16/10] w-full rounded-none" />
          <div className="flex gap-3 p-4">
            <SkeletonBlock className="size-9 shrink-0 rounded-full" />
            <div className="flex-1">
              <SkeletonBlock className="h-4 w-[85%]" />
              <SkeletonBlock className="mt-2 h-3 w-[54%]" />
              <SkeletonBlock className="mt-3 h-3 w-[70%]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function DesktopRouteSkeleton() {
  return (
    <div className="hidden min-h-screen bg-canvas md:block">
      <div className="h-[72px] border-b border-border bg-chrome" />
      <div className="mx-auto grid max-w-[1120px] grid-cols-[minmax(0,1fr)_260px] gap-10 px-8 py-12">
        <div className="space-y-5">
          <SkeletonBlock className="h-9 w-[76%]" />
          <SkeletonBlock className="h-5 w-[58%]" />
          <div className="flex items-center gap-3 pt-2"><SkeletonBlock className="size-11 rounded-full" /><div><SkeletonBlock className="h-4 w-36" /><SkeletonBlock className="mt-2 h-3 w-24" /></div></div>
          <SkeletonBlock className="mt-8 aspect-[16/9] w-full rounded-card" />
        </div>
        <div className="space-y-4"><SkeletonBlock className="h-5 w-32" /><SkeletonBlock className="h-32 w-full rounded-card" /><SkeletonBlock className="h-32 w-full rounded-card" /></div>
      </div>
    </div>
  );
}

export function HomeFeedSkeleton() {
  return (
    <>
      <div className="space-y-3 pb-[84px] md:hidden">
        {Array.from({ length: 3 }, (_, index) => <FeedCardSkeleton key={index} />)}
      </div>
      <DesktopFeedSkeleton />
    </>
  );
}

export function MobileArticleSkeleton() {
  return (
    <>
      <div className="mobile-page-no-nav-offset min-h-[812px] bg-canvas pb-14 md:hidden">
        <MobileSkeletonHeader />
        <main className="px-4 pt-4">
          <Shape className="h-5 w-full rounded" emphasis />
          <Shape className="mt-2 h-5 w-full rounded" emphasis />
          <Shape className="mt-2 h-5 w-[53%] rounded" emphasis />
          <div className="mt-4 flex items-center gap-3"><Shape className="size-10 rounded-full" emphasis /><div><Shape className="h-3 w-[120px]" emphasis /><Shape className="mt-1.5 h-2.5 w-20" /></div></div>
          <div className="mt-5 h-px bg-border" />
          <Shape className="mt-4 h-[180px] w-full rounded-lg" />
          <ParagraphSkeleton className="mt-4" widths={[100, 100, 100, 100, 76]} />
          <ParagraphSkeleton className="mt-4" widths={[100, 100, 53]} />
        </main>
        <div className="fixed inset-x-0 bottom-0 z-20 flex h-14 items-center justify-between border-t border-border bg-chrome px-4">
          <Shape className="h-8 w-20 rounded-pill" />
          <Shape className="h-8 w-20 rounded-pill" />
          <Shape className="size-8 rounded-full" />
        </div>
      </div>
      <DesktopRouteSkeleton />
    </>
  );
}

export function MobileProfileSkeleton() {
  return (
    <>
      <div className="mobile-page-no-nav-offset min-h-[812px] bg-canvas pb-[84px] md:hidden">
        <MobileSkeletonHeader profile />
        <main className="px-4 pt-4">
          <div className="flex items-center gap-4"><Shape className="size-[62px] rounded-full" /><div><Shape className="h-4 w-[150px]" emphasis /><Shape className="mt-1.5 h-3 w-[100px]" /></div></div>
          <Shape className="mt-4 h-2.5 w-full" />
          <Shape className="mt-1.5 h-2.5 w-[70%]" />
          <div className="mt-4 grid grid-cols-3 gap-3">
            {Array.from({ length: 3 }, (_, index) => <div key={index} className="h-[55px] rounded-lg border border-border bg-surface px-4 pt-3"><Shape className="h-4 w-[30px]" emphasis /><Shape className="mt-1.5 h-2.5 w-[50px]" /></div>)}
          </div>
          <div className="mt-4 grid grid-cols-3 border-b border-border pb-2"><Shape className="mx-auto h-3.5 w-[60px]" emphasis /><Shape className="mx-auto h-3.5 w-[60px]" /><Shape className="mx-auto h-3.5 w-[60px]" /></div>
          <div className="mt-4 rounded-lg border border-border bg-surface p-2.5"><div className="flex gap-3"><Shape className="size-[50px] rounded-md" /><div className="flex-1 pt-2.5"><Shape className="h-3 w-full" emphasis /><Shape className="mt-1.5 h-2.5 w-[46%]" /></div></div></div>
        </main>
        <MobileBottomNavSkeleton active="profile" />
      </div>
      <DesktopRouteSkeleton />
    </>
  );
}

function ParagraphSkeleton({ className, widths }: { className: string; widths: number[] }) {
  return <div className={`${className} space-y-2`}>{widths.map((width, index) => <Shape key={index} className="h-3 rounded" style={{ width: `${width}%` }} />)}</div>;
}
