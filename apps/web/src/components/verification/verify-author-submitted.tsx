"use client";

import { useRouter } from "next/navigation";
import { CheckIcon, ClockIcon } from "@/components/ui/icons";
import { VerificationStatusDialog } from "@/components/verification/verification-status-dialog";
import { REVIEW_TIME_LINE } from "@/lib/review-sla";

// 10.03 Verification Submitted (262:16). The applicant's receipt.
//
// The review-time line the frames draw is here, from `lib/review-sla.ts`.
// It was pulled twice before on the reasoning that no queue could honour
// it — wrong about what kind of fact it is. The founder confirmed his team
// replies inside that window, so it is his statement, not an invented SLA,
// and it belongs on the screen where an applicant is left waiting.
export function VerifyAuthorSubmitted() {
  const router = useRouter();

  return (
    <VerificationStatusDialog
      ariaLabel="Application submitted"
      icon={
        <span className="flex size-14 items-center justify-center rounded-full bg-accent/15 text-accent">
          <CheckIcon className="size-7" strokeWidth={2.25} aria-hidden="true" />
        </span>
      }
      title="Application Submitted"
      body="Thank you for applying to become a verified publisher on Bookween."
      strip={
        <div className="flex items-center gap-3 text-[13px] font-semibold text-gold">
          <ClockIcon className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>{REVIEW_TIME_LINE}</span>
        </div>
      }
      primary={{ label: "Done", onClick: () => router.push("/") }}
    >
      <div className="flex flex-col gap-4 px-6 pt-2 text-left text-sm leading-[1.55] text-text-muted">
        <p>
          Our team will review your application based on your work, profession, expertise, or
          established background. We take this process seriously because every verification helps
          protect the time and trust of Bookween readers.
        </p>
        <p>You&apos;ll be notified once a decision has been made.</p>
      </div>
    </VerificationStatusDialog>
  );
}
