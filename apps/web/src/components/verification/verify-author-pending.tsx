"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClockIcon } from "@/components/ui/icons";
import { VerificationStatusDialog } from "@/components/verification/verification-status-dialog";
import { formatShortDate } from "@/lib/feed-format";
import { REVIEW_TIME_LINE } from "@/lib/review-sla";

type MyApplication = {
  application: {
    category: string;
    status: "pending" | "approved" | "rejected";
    createdAt: string;
  } | null;
  verifiedCategory: string | null;
};

// 10.04 Verification Pending — Dialog (265:112). The state between
// submitting and a staff decision.
//
// The strip carries two facts: the date the application really was
// submitted, and how long the team takes to reply. The second used to be
// refused as an SLA nothing could honour — the founder has since confirmed
// it is his team's real turnaround, so it lives in `lib/review-sla.ts` and
// is stated here, where someone waiting is actually asking the question.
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

  return (
    <VerificationStatusDialog
      ariaLabel="Verification pending"
      icon={<ClockIcon className="size-9 text-gold" strokeWidth={2} aria-hidden="true" />}
      title="Verification Pending"
      body={`Your ${application.category} verification request is currently under review. You'll be able to write and publish articles once your account is verified.`}
      strip={
        <div className="flex flex-col gap-2 text-[13px] font-semibold text-gold">
          <div className="flex items-center gap-3">
            <ClockIcon className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Submitted {formatShortDate(new Date(application.createdAt))}</span>
          </div>
          <span className="pl-7 font-medium text-text-muted">{REVIEW_TIME_LINE}</span>
        </div>
      }
      primary={{ label: "Go Back", onClick: () => router.push("/") }}
    />
  );
}
