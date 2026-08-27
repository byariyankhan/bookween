"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { XIcon } from "@/components/ui/icons";
import { VerificationStatusDialog } from "@/components/verification/verification-status-dialog";

type MyApplication = {
  application: {
    status: "pending" | "approved" | "rejected";
    decisionReason: string | null;
  } | null;
  verifiedCategory: string | null;
};

// 10.06 Verification Rejected — Dialog (265:80). Shows the reviewer's real
// written reason, because "rejected" with no reason is a decision the
// applicant cannot act on, and re-applying blind wastes both sides' time.
export function AccountUpdateRejected() {
  const router = useRouter();
  const [application, setApplication] = useState<MyApplication["application"]>(null);

  useEffect(() => {
    fetch("/api/verification/applications/me")
      .then((response) => (response.ok ? (response.json() as Promise<MyApplication>) : null))
      .then((data) => {
        // No real rejected application on this account — nothing real to
        // show here.
        if (!data?.application || data.application.status !== "rejected") {
          router.replace("/");
          return;
        }
        setApplication(data.application);
      });
  }, [router]);

  if (!application) return null;

  return (
    <VerificationStatusDialog
      ariaLabel="Verification rejected"
      icon={<XIcon className="size-9 text-error" strokeWidth={2.25} aria-hidden="true" />}
      title="Verification Rejected"
      body="Unfortunately, your verification request could not be approved at this time."
      strip={
        <div className="flex flex-col gap-2 text-left">
          <p className="text-[11px] font-semibold uppercase tracking-[1.5px] text-error">Reason</p>
          <p className="text-[13px] leading-5 text-text-muted">
            {application.decisionReason || "No reason was provided."}
          </p>
        </div>
      }
      primary={{
        label: "Reapply for Verification",
        onClick: () => router.push("/verify-author"),
      }}
      onDismiss={() => router.push("/")}
    >
      <div className="flex flex-col gap-3 px-6 pb-2 pt-4 text-left">
        <p className="text-sm font-semibold text-text">To reapply, please provide:</p>
        <p className="text-[13px] leading-5 text-text-muted">
          A valid government-issued ID or professional credential, links to your published work or
          portfolio, and an updated profile with accurate information.
        </p>
      </div>
    </VerificationStatusDialog>
  );
}
