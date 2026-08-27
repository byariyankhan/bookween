"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon } from "@/components/ui/icons";
import { CategoryBadgeIcon } from "@/components/verification/verification-badges";
import { formatRelativeTime } from "@/lib/feed-format";
import { AccountUpdateSheet } from "./account-update-sheet";

type MyApplication = {
  application: { reviewedAt: string | null } | null;
  verifiedCategory: string | null;
  verifiedCategoryLabel: string | null;
};

// Verification Approved — the outcome dialog, with the writer's real
// category badge and the real decision time.
//
// It has NO numbered frame: section 10 draws Entry, Application,
// Submitted, Pending, Update Required and Rejected, and stops. This screen
// was built from the older desktop popup (269:2211) and is the only place
// an approval is announced, so it stays — but the frame set is missing the
// one outcome writers actually want.
export function AccountUpdateApproved() {
  const router = useRouter();
  const [isOpeningProfile, setIsOpeningProfile] = useState(false);
  const [data, setData] = useState<MyApplication | null>(null);

  useEffect(() => {
    fetch("/api/verification/applications/me")
      .then((response) => (response.ok ? (response.json() as Promise<MyApplication>) : null))
      .then((result) => {
        // No real approved verification on this account — this screen has
        // nothing real to show.
        if (!result?.verifiedCategory) {
          router.replace("/");
          return;
        }
        setData(result);
      });
  }, [router]);

  async function openProfile() {
    setIsOpeningProfile(true);
    try {
      const response = await fetch("/api/user/profile-code");
      const profileData = (await response.json().catch(() => null)) as { code?: string | null } | null;
      router.push(profileData?.code ? `/id/${profileData.code}` : "/settings");
    } finally {
      setIsOpeningProfile(false);
    }
  }

  if (!data?.verifiedCategory) return null;

  // Desktop popup per Figma frame 269:2211 (desktop-account-update-popup).
  const desktop = (
    <div className="flex flex-col items-center gap-5 text-center">
      <span className="flex size-14 items-center justify-center rounded-full border-[2.5px] border-online text-online">
        <CheckIcon className="size-6" strokeWidth={2.5} aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-3">
        <h1 className="text-[24px] font-bold text-text">Verification Approved</h1>
        <p className="text-[15px] leading-[1.5] text-text-muted">
          Congratulations! Your verification request has been approved. You&apos;re now a verified author on Bookween.
        </p>
      </div>
      <span className="flex items-center gap-2 rounded-pill border border-accent bg-accent/[0.12] px-4 py-2 text-[13px] font-semibold uppercase text-accent">
        <CategoryBadgeIcon slug={data.verifiedCategory} className="size-4" aria-hidden="true" />
        {data.verifiedCategoryLabel ?? "Verified Publisher"}
      </span>
      {data.application?.reviewedAt && (
        <p className="text-[12px] font-medium text-text-muted">
          {formatRelativeTime(new Date(data.application.reviewedAt))}
        </p>
      )}
      <div className="h-px w-full bg-border" />
      <div className="flex w-full flex-col items-center gap-4">
        <button
          type="button"
          disabled={isOpeningProfile}
          onClick={() => void openProfile()}
          className="flex w-full items-center justify-center rounded-[24px] bg-accent py-3.5 text-[15px] font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isOpeningProfile ? "Opening profile..." : "View Profile"}
        </button>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="text-sm font-semibold text-text-muted underline transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          Dismiss
        </button>
      </div>
    </div>
  );

  return (
    <AccountUpdateSheet desktop={desktop} desktopClassName="md:w-[460px]">
      <div className="px-6 pt-10 text-center">
          <CheckIcon className="mx-auto size-6 text-online" strokeWidth={2.5} aria-hidden="true" />
          <h1 className="mt-8 text-[21px] font-bold leading-7 text-text">Verification Approved</h1>
          <p className="mt-3 text-sm leading-5 text-text-muted">
            Congratulations! Your verification request has been approved. You&apos;re now a verified author on Bookween.
          </p>
      </div>

      <div className="mt-4 border-y border-border bg-canvas px-6 py-3">
          <p className="text-[12px] font-semibold text-text">Your Badge</p>
          <div className="mt-1 flex items-center gap-2 text-[12px] text-accent">
            <CategoryBadgeIcon slug={data.verifiedCategory} className="size-4" aria-hidden="true" />
            <span>{data.verifiedCategoryLabel ?? "Verified Publisher"}</span>
          </div>
      </div>

      {data.application?.reviewedAt && (
        <p className="px-6 pt-3 text-[11px] text-text-muted">
          {formatRelativeTime(new Date(data.application.reviewedAt))}
        </p>
      )}

      <div className="px-6 pt-4">
          <button
            type="button"
            disabled={isOpeningProfile}
            onClick={() => void openProfile()}
            className="flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isOpeningProfile ? "Opening profile..." : "View Profile"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mt-2 flex h-10 w-full items-center justify-center text-[13px] font-medium text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            Dismiss
          </button>
      </div>
    </AccountUpdateSheet>
  );
}
