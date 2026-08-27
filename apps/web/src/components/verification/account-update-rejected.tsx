"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { XIcon } from "@/components/ui/icons";
import { AccountUpdateSheet } from "./account-update-sheet";

type MyApplication = {
  application: { status: "pending" | "approved" | "rejected"; decisionReason: string | null } | null;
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

  // Desktop popup per Figma frame 269:2235 (desktop-account-rejected-popup).
  const desktop = (
    <div className="flex flex-col items-center gap-5 text-center">
      <span className="flex size-14 items-center justify-center rounded-full border-[2.5px] border-error text-error">
        <XIcon className="size-6" strokeWidth={2.25} aria-hidden="true" />
      </span>
      <h1 className="text-[24px] font-bold text-text">Verification Rejected</h1>
      <p className="text-[15px] leading-[1.5] text-text-muted">
        Unfortunately, your verification request could not be approved at this time.
      </p>
      <div className="flex w-full flex-col gap-2 rounded-[12px] border border-border bg-canvas p-4 text-left">
        <h2 className="text-[12px] font-bold uppercase text-error">Reason</h2>
        <p className="text-sm leading-[1.4] text-text">
          {application.decisionReason || "No reason was provided."}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-[13px] leading-[1.5] text-text-muted">To reapply, please provide:</p>
        <p className="text-sm leading-[1.5] text-text">
          A valid government-issued ID or professional credential, links to your published work or portfolio, and an updated profile with accurate information.
        </p>
      </div>
      <div className="flex w-full flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => router.push("/verify-author")}
          className="flex w-full items-center justify-center rounded-[24px] bg-accent py-3.5 text-[15px] font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Reapply for Verification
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
    <AccountUpdateSheet desktop={desktop} desktopClassName="md:w-[480px]">
      <div className="px-6 pt-10 text-center">
        <XIcon className="mx-auto size-6 text-error" strokeWidth={2.25} aria-hidden="true" />
        <h1 className="mt-8 text-[21px] font-bold leading-7 text-text">Verification Rejected</h1>
        <p className="mt-3 text-sm leading-5 text-text-muted">
          Unfortunately, your verification request could not be approved at this time.
        </p>
      </div>

      <div className="mt-4 border-y border-border bg-canvas px-6 py-4">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-error">Reason</h2>
        <p className="mt-2 text-[13px] leading-[1.55] text-text-muted">
          {application.decisionReason || "No reason was provided."}
        </p>
      </div>

      <div className="px-6 pt-4">
        <h2 className="text-[14px] font-semibold text-text">To reapply, please provide:</h2>
        <p className="mt-3 text-[13px] leading-[1.55] text-text-muted">
          A valid government-issued ID or professional credential, links to your published work or portfolio, and an updated profile with accurate information.
        </p>

        <button
          type="button"
          onClick={() => router.push("/verify-author")}
          className="mt-6 flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Reapply for Verification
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
