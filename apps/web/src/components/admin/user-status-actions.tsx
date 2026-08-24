"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Suspend / reinstate one account. The API re-validates everything
// independently (staff role, reason required, never staff or self) — this
// is responsiveness, not the gate.
export function UserStatusActions({
  userId,
  userName,
  status,
}: {
  userId: string;
  userName: string;
  status: "active" | "suspended";
}) {
  const router = useRouter();
  const [isConfirming, setIsConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(action: "suspend" | "reinstate") {
    if (action === "suspend" && reason.trim().length === 0) {
      setError("A reason is required to suspend an account.");
      return;
    }
    setIsSubmitting(true);
    setError(null);

    const response = await fetch(`/api/admin/users/${userId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason: action === "suspend" ? reason.trim() : undefined }),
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

  if (status === "suspended") {
    return (
      <div className="flex flex-col items-end gap-1">
        {error && <p className="text-xs text-error">{error}</p>}
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void submit("reinstate")}
          className="rounded-pill border border-border px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Reinstating…" : "Reinstate"}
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
        Suspend
      </button>
    );
  }

  return (
    <div className="flex w-full max-w-[320px] flex-col gap-2">
      <label htmlFor={`suspend-reason-${userId}`} className="text-xs font-medium text-text">
        Why is {userName} being suspended?
      </label>
      <textarea
        id={`suspend-reason-${userId}`}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        rows={2}
        maxLength={1000}
        placeholder="Shown to the user on their suspended screen."
        className="resize-y rounded-control border border-border bg-message-input px-3 py-2 text-xs text-text outline-none focus:border-accent"
      />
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
          onClick={() => void submit("suspend")}
          className="flex-1 rounded-pill bg-[#DC3C3C] px-3 py-1.5 text-xs font-semibold text-text hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Suspending…" : "Confirm"}
        </button>
      </div>
    </div>
  );
}
