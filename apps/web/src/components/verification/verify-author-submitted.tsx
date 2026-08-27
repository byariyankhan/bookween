"use client";

import { useRouter } from "next/navigation";
import { CheckIcon } from "@/components/ui/icons";
import { VerificationStatusDialog } from "@/components/verification/verification-status-dialog";

// 10.03 Verification Submitted (262:16). The applicant's receipt.
//
// The desktop tree this replaced ended on "Estimated review time: 3-5
// business days" while the mobile tree beside it did not — the same screen
// promising a deadline at one width and not the other. The line is the one
// the founder permanently banned; there is no review queue that could
// honour it, so the merged screen keeps the mobile version's honesty.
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
