"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Decision = "approve" | "reject" | "fail" | "paid";

// The staff controls on one withdrawal request. Which buttons exist depends
// on where the request currently is — a rejected request has no "mark paid",
// and offering one would only produce a 409 the reviewer has to interpret.
const FOR_STATUS: Record<string, Decision[]> = {
  requested: ["approve", "reject"],
  approved: ["paid", "fail", "reject"],
};

const LABEL: Record<Decision, string> = {
  approve: "Approve",
  reject: "Reject",
  fail: "Mark failed",
  paid: "Mark paid",
};

// Rejecting or failing takes money back off a writer's screen, so both
// require a reason they will read.
const NEEDS_REASON: Decision[] = ["reject", "fail"];

export function WithdrawalActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [pending, setPending] = useState<Decision | null>(null);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const available = FOR_STATUS[status] ?? [];
  if (available.length === 0) return null;

  async function decide(decision: Decision) {
    if (NEEDS_REASON.includes(decision) && reason.trim().length === 0) {
      setPending(decision);
      setError("Give the writer a reason.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    const response = await fetch(`/api/admin/withdrawals/${id}/decide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, reason: reason.trim() || undefined }),
    });
    setIsSubmitting(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "That didn't work.");
      return;
    }
    setPending(null);
    setReason("");
    router.refresh();
  }

  return (
    <div className="mt-3 space-y-2">
      {pending && NEEDS_REASON.includes(pending) ? (
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={2}
          placeholder="Why — the writer sees this"
          className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-text"
        />
      ) : null}
      <div className="flex flex-wrap gap-2">
        {available.map((decision) => (
          <button
            key={decision}
            type="button"
            disabled={isSubmitting}
            onClick={() => decide(decision)}
            className="rounded-control border border-border px-3 py-1.5 text-xs font-semibold text-text hover:bg-white/[0.06] disabled:opacity-50"
          >
            {LABEL[decision]}
          </button>
        ))}
      </div>
      {error ? <p className="text-xs text-admin-danger">{error}</p> : null}
    </div>
  );
}
