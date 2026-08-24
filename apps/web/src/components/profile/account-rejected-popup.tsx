"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { XIcon } from "@/components/ui/icons";
import { AccountUpdateSheet } from "./account-update-sheet";

type MyApplication = {
  application: { status: "pending" | "approved" | "rejected"; decisionReason: string | null } | null;
  verifiedCategory: string | null;
};

export function AccountRejectedPopup() {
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
    <AccountUpdateSheet>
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
