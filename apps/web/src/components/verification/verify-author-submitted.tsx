"use client";

import { useRouter } from "next/navigation";
import { CheckIcon, ClockIcon } from "@/components/ui/icons";
import { AccountUpdateSheet } from "./account-update-sheet";

// 10.03 Verification Submitted (262:16). Rendered from the real
// application, not from client state after a POST: this is the applicant's
// receipt, and it should show what the server actually recorded.
export function VerifyAuthorSubmitted() {
  const router = useRouter();

  const doneButton = (
    <button
      type="button"
      onClick={() => router.push("/")}
      className="flex h-12 w-full items-center justify-center rounded-[24px] bg-accent text-[15px] font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
    >
      Done
    </button>
  );

  // Desktop popup per Figma frame 269:1207 (desktop-verify-submitted).
  // The frame's estimated-review-time line is rendered as designed —
  // same SLA note as the pending popup.
  const desktop = (
    <div className="flex flex-col items-center gap-6 p-2">
      <span className="flex size-[72px] items-center justify-center rounded-full border border-border bg-canvas text-accent">
        <CheckIcon className="size-9" strokeWidth={2} aria-hidden="true" />
      </span>
      <div className="flex w-full flex-col gap-3 text-[15px] leading-[22px] text-text">
        <h1 className="text-[26px] font-bold leading-8">Application Submitted</h1>
        <p>Thank you for applying to become a verified publisher on Bookween.</p>
        <p>
          Our team will review your application based on your work, profession, expertise, or established background. We take this process seriously because every verification helps protect the time and trust of Bookween readers.
        </p>
        <p>You&apos;ll be notified once a decision has been made.</p>
      </div>
      <div className="flex w-full items-center gap-2 text-[13px] text-text-muted">
        <ClockIcon className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>Estimated review time: 3-5 business days</span>
      </div>
      <div className="w-full pt-2">{doneButton}</div>
    </div>
  );

  return (
    <AccountUpdateSheet desktop={desktop} desktopClassName="md:w-[480px]">
      <div className="px-7">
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

        <button
          type="button"
          onClick={() => router.push("/")}
          className="mt-6 flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Done
        </button>
      </div>
    </AccountUpdateSheet>
  );
}
