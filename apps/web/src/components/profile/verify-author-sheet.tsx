"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function VerifyAuthorSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[220] md:hidden">
      <button
        type="button"
        aria-label="Close author verification"
        className="absolute inset-0 bg-black/55"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="verify-author-title"
        className="animate-[fade-in-up_200ms_ease-out_both] absolute inset-x-0 bottom-0 min-h-[570px] rounded-t-[28px] bg-surface px-7 pb-[calc(58px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_rgb(0_0_0/0.35)]"
      >
        <div className="mx-auto h-1 w-10 rounded-pill bg-[#4D5966]/50" aria-hidden="true" />

        <div className="mt-8">
          <h2 id="verify-author-title" className="max-w-[290px] text-[24px] font-bold leading-[1.25] text-text">
            Publishing on Bookween is earned.
          </h2>

          <div className="mt-8 space-y-5 text-[14px] leading-[1.55] text-text-muted">
            <p>
              Bookween values the time and effort of every reader. That&apos;s why publishing is limited to people whose work, profession, expertise, or established background has been reviewed and verified by Bookween.
            </p>
            <p>
              We want every article here to feel worth opening, worth reading, and worth the time someone gives to it.
            </p>
            <p>
              If you have something thoughtful and valuable to contribute, apply for verification and become a verified publisher on Bookween.
            </p>
          </div>
        </div>

        <div className="absolute inset-x-7 bottom-[calc(34px+env(safe-area-inset-bottom))] grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-pill border border-[#33404D] text-sm font-semibold text-text transition-colors hover:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-accent"
          >
            Dismiss
          </button>
          <button
            type="button"
            onClick={() => router.push("/verify-author")}
            className="h-12 rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            Apply Now
          </button>
        </div>
      </section>
    </div>
  );
}
