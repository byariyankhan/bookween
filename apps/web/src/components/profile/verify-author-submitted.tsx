"use client";

import { useRouter } from "next/navigation";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { CheckIcon, ClockIcon } from "@/components/ui/icons";

export function VerifyAuthorSubmitted() {
  const router = useRouter();

  return (
    <main className="min-h-screen bg-canvas text-text md:flex md:justify-center md:bg-[#050912] md:py-8">
      <MobileBottomSheet
        ariaLabel="Verification application submitted"
        onClose={() => router.push("/")}
        className="min-h-screen w-full bg-surface px-7 pt-3 md:min-h-[589px] md:max-w-[375px] md:rounded-[28px] md:shadow-card"
      >

        <div className="mt-7 flex h-[72px] w-8 items-center justify-center rounded-pill bg-accent/15 text-accent">
          <CheckIcon className="size-6" strokeWidth={2.25} aria-hidden="true" />
        </div>

        <h1 className="mt-7 text-[22px] font-bold leading-7 text-text">Application Submitted</h1>

        <div className="mt-6 space-y-4 text-[14px] leading-[1.55] text-text-muted">
          <p>Thank you for applying to become a verified publisher on Bookween.</p>
          <p>
            Our team will review your application based on your work, profession, expertise, or established background. We take this process seriously because every verification helps protect the time and trust of Bookween readers.
          </p>
          <p>You&apos;ll be notified once a decision has been made.</p>
        </div>

        <div className="mt-6 flex h-11 items-center gap-3 rounded-control bg-canvas px-4 text-[13px] text-text-muted">
          <ClockIcon className="size-4 shrink-0 text-accent" aria-hidden="true" />
          <span>Estimated review time: 3-5 business days</span>
        </div>

        <button
          type="button"
          onClick={() => router.push("/")}
          className="mt-6 flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Done
        </button>
      </MobileBottomSheet>
    </main>
  );
}
