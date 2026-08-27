"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon } from "@/components/ui/icons";
import { CategoryBadgeIcon } from "@/components/verification/verification-badges";
import { VerificationStatusDialog } from "@/components/verification/verification-status-dialog";
import { formatRelativeTime } from "@/lib/feed-format";

type MyApplication = {
  application: { reviewedAt: string | null } | null;
  verifiedCategory: string | null;
  verifiedCategoryLabel: string | null;
};

// 10.05 Verification Approved — Dialog (265:60).
//
// This screen existed before the frame did: it was built from an older
// desktop popup, and the numbered set went Entry → Application →
// Submitted → Pending → Update Required → Rejected, with no approval in
// it. The founder's redesign replaced Update Required with this, which is
// the outcome an applicant is actually waiting for.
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
      const profileData = (await response.json().catch(() => null)) as {
        code?: string | null;
      } | null;
      router.push(profileData?.code ? `/id/${profileData.code}` : "/settings");
    } finally {
      setIsOpeningProfile(false);
    }
  }

  if (!data?.verifiedCategory) return null;

  return (
    <VerificationStatusDialog
      ariaLabel="Verification approved"
      icon={<CheckIcon className="size-9 text-online" strokeWidth={2.5} aria-hidden="true" />}
      title="Verification Approved"
      body="Congratulations! Your verification request has been approved. You're now a verified author on Bookween."
      strip={
        <div className="flex items-center gap-3">
          <CategoryBadgeIcon
            slug={data.verifiedCategory}
            className="size-4 shrink-0 text-accent"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-text">Your Badge</p>
            {/* The writer's REAL category, not the frame's flat "Verified
                Writer": an approved photographer is not an author, and the
                badge beside their name will not say so either. */}
            <p className="text-xs text-accent">
              {data.verifiedCategoryLabel ?? "Verified Publisher"}
            </p>
          </div>
        </div>
      }
      primary={{
        label: isOpeningProfile ? "Opening profile…" : "View Profile",
        onClick: () => void openProfile(),
        disabled: isOpeningProfile,
      }}
      onDismiss={() => router.push("/")}
    >
      {data.application?.reviewedAt && (
        <p className="px-6 pt-3 text-xs text-body">
          {formatRelativeTime(new Date(data.application.reviewedAt))}
        </p>
      )}
    </VerificationStatusDialog>
  );
}
