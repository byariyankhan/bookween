"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Remove a writer's writing access, or give it back.
//
// `profile.verifiedCategory` is the permission itself, and every writing
// surface re-reads it per request, so this takes effect on the writer's next
// keystroke rather than their next sign-in. Nothing they have already
// published is touched — removing permission to write is a different decision
// from removing what was written.
//
// The API re-validates all of it independently (admin session, a reason,
// whether there is anything to remove). This is the control, not the gate.
export function UserWritingActions({
  userId,
  userName,
  verifiedCategory,
  restorableCategory,
}: {
  userId: string;
  userName: string;
  /** Non-null means they can write today. */
  verifiedCategory: string | null;
  /** What a restore would put back: their last approved application's category. */
  restorableCategory: string | null;
}) {
  const router = useRouter();
  const [isConfirming, setIsConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(action: "revoke" | "restore") {
    if (action === "revoke" && reason.trim().length === 0) {
      setError("A reason is required to remove writing access.");
      return;
    }
    setIsSubmitting(true);
    setError(null);

    const response = await fetch(`/api/admin/users/${userId}/writing`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason: reason.trim() || undefined }),
    });

    setIsSubmitting(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Something went wrong — try again.");
      return;
    }

    setIsConfirming(false);
    setReason("");
    router.refresh();
  }

  // A reader who was never approved has nothing to remove and nothing to put
  // back, so they get no control at all rather than a disabled one.
  if (verifiedCategory === null && restorableCategory === null) return null;

  if (verifiedCategory === null) {
    return (
      <div className="flex flex-col items-end gap-1">
        {error && <p className="text-xs text-error">{error}</p>}
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void submit("restore")}
          className="rounded-pill border border-border px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Restoring…" : "Restore writing"}
        </button>
      </div>
    );
  }

  if (!isConfirming) {
    return (
      <button
        type="button"
        onClick={() => setIsConfirming(true)}
        className="rounded-pill border border-error/40 px-3 py-1.5 text-xs font-semibold text-error transition-colors hover:bg-error/10"
      >
        Remove writing
      </button>
    );
  }

  return (
    <div className="flex w-full max-w-[320px] flex-col gap-2">
      <label htmlFor={`writing-reason-${userId}`} className="text-xs font-medium text-text">
        Why is {userName} losing writing access?
      </label>
      <textarea
        id={`writing-reason-${userId}`}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        rows={2}
        maxLength={1000}
        placeholder="Recorded in the verification audit log."
        className="resize-y rounded-control border border-border bg-message-input px-3 py-2 text-xs text-text outline-none focus:border-accent"
      />
      <p className="text-[11px] leading-4 text-text-muted">
        Their published articles stay up. They keep their account and can read as before.
      </p>
      {error && <p className="text-xs text-error">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            setIsConfirming(false);
            setError(null);
          }}
          className="flex-1 rounded-pill border border-border px-3 py-1.5 text-xs font-semibold text-text hover:bg-surface-hover disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void submit("revoke")}
          className="flex-1 rounded-pill bg-[#DC3C3C] px-3 py-1.5 text-xs font-semibold text-text hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Removing…" : "Confirm"}
        </button>
      </div>
    </div>
  );
}
