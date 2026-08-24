"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// The only client-interactive part of the otherwise server-rendered detail
// page. The server-side decide route re-validates everything (staff role,
// application still pending, reason required to reject) independently —
// this component's own validation is just responsiveness, not the real
// gate.
export function DecisionActions({
  applicationId,
  endpoint = "/api/admin/verification/applications",
  returnTo = "/admin/verification",
}: {
  applicationId: string;
  // The decide endpoint's collection base and the page to return to —
  // defaults keep the original verification behavior; the monetization
  // queue passes its own.
  endpoint?: string;
  returnTo?: string;
}) {
  const router = useRouter();
  const [isRejecting, setIsRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "reject") {
    if (decision === "reject" && reason.trim().length === 0) {
      setError("A reason is required to reject an application.");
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

    router.push(returnTo);
    router.refresh();
  }

  return (
    <div className="mt-6 flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
      {error && <p className="text-sm text-error">{error}</p>}

      {isRejecting ? (
        <>
          <label htmlFor="reject-reason" className="text-sm font-medium text-text">
            Reason for rejection
          </label>
          <textarea
            id="reject-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Shown to the applicant."
            className="resize-y rounded-control border border-border bg-message-input px-3.5 py-2.5 text-sm text-text outline-none focus:border-accent"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setIsRejecting(false);
                setError(null);
              }}
              disabled={isSubmitting}
              className="h-10 flex-1 rounded-pill border border-text-muted/30 bg-surface text-sm font-semibold text-text hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void decide("reject")}
              disabled={isSubmitting}
              className="h-10 flex-1 rounded-pill bg-[#DC3C3C] text-sm font-semibold text-text hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Rejecting…" : "Confirm Rejection"}
            </button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setIsRejecting(true)}
            disabled={isSubmitting}
            className="h-10 flex-1 rounded-pill border border-text-muted/30 bg-surface text-sm font-semibold text-text hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => void decide("approve")}
            disabled={isSubmitting}
            className="btn-primary h-10 flex-1 rounded-pill text-sm font-semibold text-accent-contrast hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Approving…" : "Approve"}
          </button>
        </div>
      )}
    </div>
  );
}
