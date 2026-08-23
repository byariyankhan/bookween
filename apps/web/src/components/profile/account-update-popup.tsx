"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, VerificationBadgeIcon } from "@/components/ui/icons";
import { AccountUpdateSheet } from "./account-update-sheet";

export function AccountUpdatePopup() {
  const router = useRouter();
  const [isOpeningProfile, setIsOpeningProfile] = useState(false);

  async function openProfile() {
    setIsOpeningProfile(true);
    try {
      const response = await fetch("/api/user/profile-code");
      const data = (await response.json().catch(() => null)) as { code?: string | null } | null;
      router.push(data?.code ? `/id/${data.code}` : "/settings");
    } finally {
      setIsOpeningProfile(false);
    }
  }

  return (
    <AccountUpdateSheet>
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
            <VerificationBadgeIcon className="size-4" aria-hidden="true" />
            <span>Verified Writer</span>
          </div>
      </div>

      <p className="px-6 pt-3 text-[11px] text-text-muted">1 hour ago</p>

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
