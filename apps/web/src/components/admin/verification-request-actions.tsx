"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Inline Approve / Reject on a queue card (Figma 390:10) or table row
// (478:6 — the monetization queue passes its own endpoint). The decide
// route re-validates everything independently — admin session, application
// still pending, reason required to reject — so this is responsiveness,
// not the gate. Reject expands into a reason field because both decide
// routes genuinely refuse a reasonless rejection; a bare frame-style
// Reject button would just bounce off a 400.
export function VerificationRequestActions({
  applicationId,
  endpoint = "/api/admin/verification/applications",
}: {
  applicationId: string;
  endpoint?: string;
}) {
  const router = useRouter();
  const [isRejecting, setIsRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "reject") {
    if (decision === "reject" && reason.trim().length === 0) {
      setError("A reason is required to reject.");
      return;
    }
    setIsSubmitting(true);
    setError(null);

    const response = await fetch(`${endpoint}/${applicationId}/decide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, reason: decision === "reject" ? reason.trim() : undefined }),
    });

    setIsSubmitting(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Something went wrong — try again.");
      return;
    }
    router.refresh();
  }

  if (isRejecting) {
    return (
      <div className="flex w-full flex-col gap-2 sm:w-[320px]">
        {error && <p className="text-xs text-error">{error}</p>}
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={2}
          maxLength={1000}
          placeholder="Reason shown to the applicant…"
          className="w-full rounded-md border border-admin-border bg-canvas px-3 py-2 text-[12px] text-text outline-none focus:border-accent"
        />
        <div className="flex gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void decide("reject")}
            className="rounded-md bg-error px-3.5 py-2 text-[12px] font-semibold text-white transition-opacity disabled:opacity-60"
          >
            {isSubmitting ? "Rejecting…" : "Confirm reject"}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              setIsRejecting(false);
              setError(null);
            }}
            className="rounded-md border border-admin-border px-3.5 py-2 text-[12px] font-semibold text-text-muted hover:text-text"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      {error && <p className="text-xs text-error">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void decide("approve")}
          className="rounded-md bg-accent px-3.5 py-2 text-[12px] font-semibold text-accent-contrast transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {isSubmitting ? "Approving…" : "Approve"}
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setIsRejecting(true)}
          className="rounded-md border border-admin-border bg-surface-hover px-3.5 py-2 text-[12px] font-semibold text-text-muted transition-colors hover:text-error"
        >
          Reject
        </button>
      </div>
    </div>
  );
}
