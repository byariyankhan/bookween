"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";

// 10.01 Verification Entry — Dialog (260:2). The gate a reader meets when
// they try to write: what verification is, and the way into applying for
// it. Mobile draws a bottom sheet, md+ a centered modal — one component.
//
// `signedOut` keeps the same explanation and changes only the way out of
// it. A visitor with no account cannot apply — verification is a review of
// a real account — so they are offered an account first, not a form that
// would refuse them at the end.
export function VerifyAuthorSheet({
  onClose,
  signedOut = false,
}: {
  onClose: () => void;
  signedOut?: boolean;
}) {
  const router = useRouter();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    // Was md:hidden (mobile-only) — the desktop navbar's Write button now
    // opens this same gate, so at md+ it renders as a centered modal card,
    // the same convention as the report/delete popups.
    <div className="fixed inset-0 z-[220] md:flex md:items-center md:justify-center">
      <button
        type="button"
        aria-label="Close author verification"
        className="absolute inset-0 bg-black/55"
        onClick={onClose}
      />
      <MobileBottomSheet
        ariaLabelledBy="verify-author-title"
        onClose={onClose}
        className="absolute inset-x-0 bottom-0 min-h-[570px] rounded-t-xl bg-surface px-7 pb-[calc(58px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_rgb(0_0_0/0.35)] md:static md:min-h-0 md:w-[480px] md:max-w-[calc(100vw-4rem)] md:rounded-xl md:border md:border-border md:p-8"
      >

        <div className="mt-8 md:mt-0">
          <h2 id="verify-author-title" className="max-w-[290px] text-[24px] font-bold leading-[1.25] text-text md:max-w-[320px] md:text-[28px] md:font-extrabold md:leading-[34px]">
            Publishing on Bookween is earned.
          </h2>

          <div className="mt-8 space-y-5 text-[14px] leading-[1.55] text-text-muted md:mt-6 md:space-y-3 md:text-[15px] md:leading-[22px] md:text-text">
            <p>
              Bookween values the time and effort of every reader. That&apos;s why publishing is limited to people whose work, profession, expertise, or established background has been reviewed and verified by Bookween.
            </p>
            <p>
              We want every article here to feel worth opening, worth reading, and worth the time someone gives to it.
            </p>
            <p>
              If you have something thoughtful and valuable to contribute, apply for verification and become a verified publisher on Bookween.
            </p>
            {signedOut && (
              <p className="text-text">
                Verification is reviewed against a Bookween account, so start with one — log in, or create an account, and you can apply from there.
              </p>
            )}
          </div>
        </div>

        <div className="absolute inset-x-7 bottom-[calc(34px+env(safe-area-inset-bottom))] grid grid-cols-2 gap-3 md:static md:mt-10">
          {signedOut ? (
            <>
              <Link
                href="/login"
                className="flex h-12 items-center justify-center rounded-control border border-border text-sm font-semibold text-text transition-colors hover:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-accent"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="flex h-12 items-center justify-center rounded-control bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
              >
                Sign up
              </Link>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="h-12 rounded-control border border-border text-sm font-semibold text-text transition-colors hover:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-accent"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => router.push("/verify-author")}
                className="h-12 rounded-control bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
              >
                Apply Now
              </button>
            </>
          )}
        </div>
      </MobileBottomSheet>
    </div>
  );
}
