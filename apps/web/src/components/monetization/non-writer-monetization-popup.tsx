"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LockIcon } from "@/components/ui/icons";

// The Figma "mobile monetization-popup-non-writer" frame (435:4): what a
// Reader (no verifiedCategory) sees on the Monetization entry — a locked
// modal explaining monetization is for verified publishers, with a real
// path into the verification application flow. Rendered by /monetization
// itself; the apply API independently 403s non-writers server-side.
export function NonWriterMonetizationPopup() {
  const router = useRouter();

  return (
    <main className="mobile-page-no-nav-offset flex min-h-screen items-center justify-center bg-canvas px-6">
      {/* Desktop popup per Figma frame 517:327
          (desktop-monetization-non-writer-popup): 500px left-aligned card
          — frame's raw palette mapped to the app tokens per the standing
          design rule. */}
      <section
        role="dialog"
        aria-label="Monetization is for verified publishers"
        className="hidden w-[500px] max-w-full flex-col gap-7 rounded-[16px] border border-border bg-surface p-8 md:flex"
      >
        <span className="flex size-12 items-center justify-center rounded-[24px] bg-accent/10 text-accent">
          <LockIcon className="size-5" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-3">
          <h1 className="text-[22px] font-bold leading-[1.3] text-text">
            Monetization is for verified publishers
          </h1>
          <p className="text-sm leading-[1.5] text-text-muted">
            Monetization is available to verified publishers who contribute original, thoughtful work. To access monetization features, you must first become a verified publisher and begin publishing.
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <Link
            href="/verify-author"
            className="flex h-11 w-full items-center justify-center rounded-[8px] bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            Apply for Verification
          </Link>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
            className="w-fit py-1 text-sm font-medium text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            Not Now
          </button>
        </div>
      </section>
      <section
        role="dialog"
        aria-label="Monetization is for verified publishers"
        className="flex w-full max-w-[320px] flex-col items-center gap-6 rounded-[24px] border border-border bg-[#141b2d] px-6 pb-7 pt-8 md:hidden"
      >
        <span className="flex size-16 items-center justify-center rounded-full bg-accent/10 text-accent">
          <LockIcon className="size-7" aria-hidden="true" />
        </span>

        <div className="flex flex-col gap-3 text-center">
          <h1 className="text-[18px] font-bold leading-[1.4] text-text">
            Monetization is for verified publishers
          </h1>
          <div className="space-y-3 text-[13px] leading-[1.6] text-text-muted">
            <p>
              Bookween monetization is available to verified publishers who contribute original,
              thoughtful work to the platform.
            </p>
            <p>
              To access monetization features, first become a verified publisher and begin
              publishing on Bookween.
            </p>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2">
          <Link
            href="/verify-author"
            className="btn-primary flex w-full items-center justify-center rounded-[14px] py-3.5 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            Apply for Verification
          </Link>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
            className="w-full rounded-[14px] bg-white/[0.04] py-3 text-sm font-medium text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            Not Now
          </button>
        </div>
      </section>
    </main>
  );
}
