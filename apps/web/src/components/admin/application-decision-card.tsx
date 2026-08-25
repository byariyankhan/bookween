"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// The 392:4 "Admin Decision" card: one optional-note textarea and two
// full-width buttons. The server is the real gate — the decide route
// re-checks the session, that the application is still pending, and that a
// reject carries a reason; approving stores the note as decisionReason
// when one is written. This component only mirrors the reject-needs-a-note
// rule for responsiveness.
export function ApplicationDecisionCard({ applicationId }: { applicationId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "reject") {
    const reason = note.trim();
    if (decision === "reject" && reason.length === 0) {
      setError("Write a note for the applicant before rejecting — it's shown to them as the reason.");
      return;
    }
    setIsSubmitting(decision);
    setError(null);

    const response = await fetch(`/api/admin/verification/applications/${applicationId}/decide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, reason: reason || undefined }),
    });

    setIsSubmitting(null);

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Something went wrong — try again.");
      return;
    }

    router.push("/admin/verification");
    router.refresh();
  }

  return (
    <section className="flex w-full flex-col gap-5 rounded-xl border border-admin-border bg-admin-surface p-6">
      <h2 className="text-lg font-semibold leading-6 text-text">Admin Decision</h2>

      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={4}
        maxLength={1000}
        placeholder="Add a note for the applicant (optional on approve, required to reject)…"
        aria-label="Note for the applicant"
        className="w-full resize-y rounded-lg border border-admin-border bg-admin-sidebar p-3 text-[13px] leading-[18px] text-text outline-none placeholder:text-text-muted focus:border-accent"
      />

      {error && <p className="text-[13px] text-admin-danger">{error}</p>}

      <div className="flex w-full flex-col gap-3">
        <button
          type="button"
          onClick={() => void decide("approve")}
          disabled={isSubmitting !== null}
          className="w-full rounded-lg bg-accent p-3.5 text-[15px] font-bold text-accent-contrast hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting === "approve" ? "Approving…" : "Approve Application"}
        </button>
        <button
          type="button"
          onClick={() => void decide("reject")}
          disabled={isSubmitting !== null}
          className="w-full rounded-lg border-[1.5px] border-admin-danger p-3.5 text-[15px] font-bold text-admin-danger hover:bg-admin-danger/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting === "reject" ? "Rejecting…" : "Reject Application"}
        </button>
      </div>
    </section>
  );
}
