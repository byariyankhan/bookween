"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClockIcon } from "@/components/ui/icons";
import { VerificationStatusDialog } from "@/components/verification/verification-status-dialog";
import { formatShortDate } from "@/lib/feed-format";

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
// It promises no review deadline. The desktop tree this replaced rendered
// "Estimated review time: 3-5 business days" — the exact line the founder
// permanently banned, re-added because an older desktop frame drew it, and
// noted in its own comment as committing to an SLA the backend does not
// track. There is no queue that could honour it. The real submitted date
// is shown instead, which is a fact.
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
        <div className="flex items-center gap-3 text-[13px] font-semibold text-gold">
          <ClockIcon className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>Submitted {formatShortDate(new Date(application.createdAt))}</span>
        </div>
      }
      primary={{ label: "Go Back", onClick: () => router.push("/") }}
    />
  );
}
