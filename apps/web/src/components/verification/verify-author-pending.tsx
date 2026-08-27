"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClockIcon } from "@/components/ui/icons";
import { formatShortDate } from "@/lib/feed-format";
import { AccountUpdateSheet } from "./account-update-sheet";

type MyApplication = {
  application: { category: string; status: "pending" | "approved" | "rejected"; createdAt: string } | null;
  verifiedCategory: string | null;
};

// 10.04 Verification Pending — Dialog (265:112). The state between
// submitting and a staff decision. It deliberately promises no review
// deadline: there is no SLA and no queue that could honour one.
export function VerifyAuthorPending() {
  const router = useRouter();
  const [application, setApplication] = useState<MyApplication["application"]>(null);

  useEffect(() => {
    fetch("/api/verification/applications/me")
      .then((response) => (response.ok ? (response.json() as Promise<MyApplication>) : null))
      .then((data) => {
        // No real pending application (already decided, or none at all) —
        // this route only makes sense while one is actually pending.
        if (!data?.application || data.application.status !== "pending") {
          router.replace("/");
          return;
        }
        setApplication(data.application);
      });
  }, [router]);

  if (!application) return null;

  // Desktop popup per Figma frame 269:2303 (desktop-verify-pending-popup).
  // The frame's "Estimated review time: 3-5 business days" line is
  // rendered as designed (the founder drew it in both the pending and
  // submitted desktop frames) — note: this commits to a review SLA the
  // backend doesn't track; mobile still shows the real submitted date.
  const desktop = (
    <div className="flex flex-col gap-5">
      <span className="flex size-14 items-center justify-center rounded-full bg-gold/[0.12] text-gold">
        <ClockIcon className="size-6" strokeWidth={2} aria-hidden="true" />
      </span>
      <h1 className="text-[24px] font-bold text-text">Verification Pending</h1>
      <p className="text-[15px] leading-[1.5] text-text-muted">
        Your verification request is currently under review. You&apos;ll be able to write and publish articles once your account is verified.
      </p>
      <div className="flex items-center justify-center gap-2 text-[13px] font-semibold text-gold">
        <ClockIcon className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>Estimated review time: 3-5 business days</span>
      </div>
      <div className="h-px w-full bg-border" />
      <button
        type="button"
        onClick={() => router.push("/")}
        className="flex w-full items-center justify-center rounded-[24px] bg-accent py-3.5 text-[15px] font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
      >
        Go Back
      </button>
    </div>
  );

  return (
    <AccountUpdateSheet desktop={desktop} desktopClassName="md:w-[420px]">
      <div className="px-6 pt-10 text-center">
        <ClockIcon className="mx-auto size-7 text-gold" strokeWidth={2} aria-hidden="true" />
        <h1 className="mt-8 text-[21px] font-bold leading-7 text-text">Verification Pending</h1>
        <p className="mt-3 text-sm leading-5 text-text-muted">
          Your {application.category} verification request is currently under review. You&apos;ll be able to write and publish articles once your account is verified.
        </p>
      </div>

      <div className="mt-4 flex min-h-11 items-center gap-3 border-y border-border bg-canvas px-6 py-3 text-[13px] font-semibold text-gold">
        <ClockIcon className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>Submitted {formatShortDate(new Date(application.createdAt))}</span>
      </div>

      <div className="px-6 pt-5">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Go Back
        </button>
      </div>
    </AccountUpdateSheet>
  );
}
