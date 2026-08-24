"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClockIcon } from "@/components/ui/icons";
import { formatShortDate } from "@/lib/feed-format";
import { AccountUpdateSheet } from "./account-update-sheet";

type MyApplication = {
  application: { category: string; status: "pending" | "approved" | "rejected"; createdAt: string } | null;
  verifiedCategory: string | null;
};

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
    <AccountUpdateSheet>
      <div className="px-6 pt-10 text-center">
        <ClockIcon className="mx-auto size-7 text-gold" strokeWidth={2} aria-hidden="true" />
        <h1 className="mt-8 text-[21px] font-bold leading-7 text-text">Verification Pending</h1>
        <p className="mt-3 text-sm leading-5 text-text-muted">
          Your {application.category} verification request is currently under review. You&apos;ll be able to write and publish articles once your account is verified.
        </p>
      </div>

      <div className="mt-4 flex min-h-11 items-center gap-3 border-y border-border bg-canvas px-6 py-3 text-[13px] font-semibold text-gold">
        <ClockIcon className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>Submitted {formatShortDate(new Date(application.createdAt))}</span>
      </div>

      <div className="px-6 pt-5">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Go Back
        </button>
      </div>
    </AccountUpdateSheet>
  );
}
