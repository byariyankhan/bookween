"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Paying one writer, from the rewards list or as a correction.
//
// The amount is typed in dollars because that is what a person reviewing
// payments thinks in, and converted to cents here — the ledger stores
// integer cents so that no balance ever depends on floating point.
export function RewardEntryForm({
  userId,
  name,
  kind,
  compact = false,
}: {
  userId: string;
  name: string;
  kind: "reward" | "adjustment";
  // Table-cell variant (the Memberships one-table view): amount + button
  // only. The description input is dropped, not hidden — the server writes
  // the dated default line, which is the founder's preferred flow anyway.
  compact?: boolean;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit() {
    const typed = amount.trim();
    const dollars = Number(typed);
    if (typed === "" || !Number.isFinite(dollars) || dollars === 0) {
      setError("Enter an amount.");
      return;
    }
    // Below a cent there is no right answer, only a silent one: 1.005 rounds
    // down to $1.00 and 2.675 rounds up to $2.68, because that is where those
    // binary values fall. Refuse rather than pick one on the admin's behalf.
    if (/\.\d{3,}$/.test(typed)) {
      setError("Amounts go to cents \u2014 two decimal places at most.");
      return;
    }
    // Math.round, not Math.trunc: 0.29 * 100 is 28.999999999999996 in binary
    // floating point, and truncating would quietly pay 28 cents.
    const cents = Math.round(dollars * 100);
    setIsSubmitting(true);
    setError(null);
    const response = await fetch("/api/admin/earnings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, kind, amountUsdCents: cents, description: description.trim() }),
    });
    setIsSubmitting(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "That didn't work.");
      return;
    }
    setAmount("");
    setDescription("");
    setDone(true);
    router.refresh();
  }

  return (
    <div className={compact ? "space-y-1" : "mt-3 space-y-2"}>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          inputMode="decimal"
          placeholder={kind === "reward" ? "Amount $" : "Amount $ (− to take back)"}
          aria-label={`Amount for ${name}`}
          className={`${compact ? "w-24" : "w-40"} rounded-control border border-border bg-surface px-3 py-1.5 text-sm text-text`}
        />
        {!compact && (
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What the writer will see (optional)"
            aria-label={`Description for ${name}`}
            className="min-w-[220px] flex-1 rounded-control border border-border bg-surface px-3 py-1.5 text-sm text-text"
          />
        )}
        <button
          type="button"
          onClick={submit}
          disabled={isSubmitting}
          className="rounded-control border border-border px-3 py-1.5 text-xs font-semibold text-text hover:bg-white/[0.06] disabled:opacity-50"
        >
          {compact ? "Pay" : kind === "reward" ? "Pay reward" : "Post adjustment"}
        </button>
      </div>
      {error ? <p className="text-xs text-admin-danger">{error}</p> : null}
      {done && !error ? <p className="text-xs text-text-muted">Posted.</p> : null}
    </div>
  );
}
