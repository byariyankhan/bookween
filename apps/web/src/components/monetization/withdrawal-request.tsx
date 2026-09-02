"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatUsdCents } from "@/lib/earnings";
import { MobileMonetizationShell } from "./mobile-monetization-shell";
import type { EarningsPayload } from "./use-earnings";

type PayoutAccount = {
  id: string;
  kind: string;
  label: string;
  last4: string | null;
  holderName: string | null;
};

// 09.05 Withdrawal Request — Writer (596:2). The screen states plainly that the
// amount is reserved immediately — that is the part writers are most likely
// to be surprised by, and finding out afterwards feels like money vanishing.
export function WithdrawalRequest({ data }: { data: EarningsPayload }) {
  const router = useRouter();
  const available = data.balance?.availableUsdCents ?? 0;
  const minimum = data.minWithdrawalUsdCents ?? 0;

  const [amount, setAmount] = useState((available / 100).toFixed(2));
  const [accounts, setAccounts] = useState<PayoutAccount[]>([]);
  const [accountId, setAccountId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // The add-account form (founder's rule, 2026-09-02: the writer submits
  // their bank or mobile-banking details; staff transfer manually from the
  // dashboard). Shown automatically while no account exists.
  const [showAddForm, setShowAddForm] = useState(false);
  const [newKind, setNewKind] = useState<"bank" | "mobile">("bank");
  const [newHolder, setNewHolder] = useState("");
  const [newNumber, setNewNumber] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newExtra, setNewExtra] = useState("");
  const [isSavingAccount, setIsSavingAccount] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/monetization/payout-accounts");
      if (!response.ok) return;
      const body = (await response.json()) as { accounts: PayoutAccount[] };
      setAccounts(body.accounts);
      if (body.accounts[0]) setAccountId(body.accounts[0].id);
    })();
  }, []);

  async function saveAccount() {
    setIsSavingAccount(true);
    setAccountError(null);
    const response = await fetch("/api/monetization/payout-accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: newKind,
        label: newLabel.trim(),
        holderName: newHolder.trim(),
        accountNumber: newNumber.trim(),
        extra: newExtra.trim(),
      }),
    });
    setIsSavingAccount(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setAccountError(body.error ?? "Couldn't save the account.");
      return;
    }
    const { id } = (await response.json()) as { id: string };
    // Re-read rather than hand-build the row: the server derives last4 and
    // owns the ordering.
    const listResponse = await fetch("/api/monetization/payout-accounts");
    if (listResponse.ok) {
      const body = (await listResponse.json()) as { accounts: PayoutAccount[] };
      setAccounts(body.accounts);
    }
    setAccountId(id);
    setShowAddForm(false);
    setNewHolder("");
    setNewNumber("");
    setNewLabel("");
    setNewExtra("");
  }

  async function submit() {
    const typed = amount.trim();
    const dollars = Number(typed);
    if (typed === "" || !Number.isFinite(dollars) || dollars <= 0) {
      setError("Enter an amount.");
      return;
    }
    // Same rule as the admin reward form: below a cent there is no right
    // answer, only a silent one, so refuse instead of choosing for them.
    if (/\.\d{3,}$/.test(typed)) {
      setError("Amounts go to cents \u2014 two decimal places at most.");
      return;
    }
    // Rounded, not truncated. Not every value needs it — 137.00 and 8.07 are
    // both exact — but 16.08 * 100 is 1607.9999999999998, and truncating
    // would ask for a cent less than the writer typed.
    const cents = Math.round(dollars * 100);
    setIsSubmitting(true);
    setError(null);
    const response = await fetch("/api/monetization/withdrawals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amountUsdCents: cents, payoutAccountId: accountId || undefined }),
    });
    setIsSubmitting(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "That didn't work.");
      return;
    }
    router.replace("/monetization/withdraw/requested");
  }

  return (
    <MobileMonetizationShell backHref="/monetization" title="Withdraw Funds" className="pb-28">
      <div className="px-4 pt-4 md:px-0 md:pt-0">
        <section className="rounded-card border border-border bg-canvas px-4 py-4">
          <div className="flex items-start justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.8px] text-text-muted">
              Available balance
            </p>
            {available >= minimum ? (
              <span className="rounded-pill bg-surface px-2 py-1 text-[10px] font-semibold uppercase text-accent-bright">
                Ready
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-[29px] font-extrabold leading-9 text-text">
            {formatUsdCents(available)}
          </p>
          <p className="mt-1 text-[11px] text-text-muted">
            Minimum withdrawal: {formatUsdCents(minimum)}
          </p>
        </section>

        <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.8px] text-text-muted">
          Withdrawal amount
        </p>
        <div className="mt-2 flex items-center gap-2 rounded-card border border-border bg-input px-4 py-3">
          <span className="text-lg font-bold text-text">$</span>
          <input
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            inputMode="decimal"
            aria-label="Withdrawal amount in US dollars"
            className="min-w-0 flex-1 bg-transparent text-lg font-bold text-text outline-none"
          />
          <button
            type="button"
            onClick={() => setAmount((available / 100).toFixed(2))}
            className="shrink-0 text-[11px] font-semibold uppercase text-accent-bright"
          >
            All available
          </button>
        </div>

        <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.8px] text-text-muted">
          Payout method
        </p>
        <section className="mt-2 rounded-card border border-border bg-canvas px-4 py-4">
          {accounts.length > 0 && (
            <div className="space-y-2">
              {accounts.map((account) => (
                <label key={account.id} className="flex items-center gap-3 text-sm text-text">
                  <input
                    type="radio"
                    name="payout-account"
                    checked={accountId === account.id}
                    onChange={() => setAccountId(account.id)}
                  />
                  <span>
                    {account.label}
                    {account.last4 ? ` ····${account.last4}` : ""}{" "}
                    <span className="text-text-muted">
                      ({account.kind === "mobile" ? "mobile banking" : "bank"}
                      {account.holderName ? ` · ${account.holderName}` : ""})
                    </span>
                  </span>
                </label>
              ))}
              {!showAddForm && (
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="text-xs font-semibold text-accent-bright"
                >
                  + Add another account
                </button>
              )}
            </div>
          )}

          {(accounts.length === 0 || showAddForm) && (
            <div className={accounts.length > 0 ? "mt-3 space-y-2" : "space-y-2"}>
              {accounts.length === 0 && (
                <p className="text-xs leading-5 text-text-muted">
                  Add the account your payouts should go to. Bookween staff transfer approved
                  withdrawals to it manually in the monthly payout window.
                </p>
              )}
              <div className="flex gap-2">
                {(
                  [
                    ["bank", "Bank account"],
                    ["mobile", "Mobile banking (bKash, Nagad…)"],
                  ] as const
                ).map(([value, title]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setNewKind(value)}
                    className={`rounded-pill border px-3 py-1.5 text-xs font-semibold ${
                      newKind === value
                        ? "border-accent bg-accent/15 text-text"
                        : "border-border text-text-muted"
                    }`}
                  >
                    {title}
                  </button>
                ))}
              </div>
              <input
                value={newHolder}
                onChange={(event) => setNewHolder(event.target.value)}
                placeholder="Account holder's name"
                aria-label="Account holder's name"
                className="w-full rounded-control border border-border bg-input px-3 py-2 text-sm text-text"
              />
              <input
                value={newNumber}
                onChange={(event) => setNewNumber(event.target.value)}
                inputMode={newKind === "mobile" ? "tel" : "text"}
                placeholder={newKind === "mobile" ? "Wallet number" : "Account number"}
                aria-label={newKind === "mobile" ? "Wallet number" : "Account number"}
                className="w-full rounded-control border border-border bg-input px-3 py-2 text-sm text-text"
              />
              <input
                value={newLabel}
                onChange={(event) => setNewLabel(event.target.value)}
                placeholder={newKind === "mobile" ? "Provider (e.g. bKash)" : "Bank name"}
                aria-label={newKind === "mobile" ? "Provider name" : "Bank name"}
                className="w-full rounded-control border border-border bg-input px-3 py-2 text-sm text-text"
              />
              <input
                value={newExtra}
                onChange={(event) => setNewExtra(event.target.value)}
                placeholder={
                  newKind === "mobile" ? "Notes (optional)" : "Branch / routing (optional)"
                }
                aria-label="Additional payout details"
                className="w-full rounded-control border border-border bg-input px-3 py-2 text-sm text-text"
              />
              {accountError ? <p className="text-xs text-error">{accountError}</p> : null}
              <button
                type="button"
                onClick={saveAccount}
                disabled={isSavingAccount}
                className="rounded-control border border-border px-4 py-2 text-xs font-bold text-text disabled:opacity-50"
              >
                {isSavingAccount ? "Saving…" : "Save payout account"}
              </button>
            </div>
          )}
        </section>

        <section className="mt-4 rounded-card border border-border bg-chrome px-4 py-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.7px] text-text-muted">
            Monthly payout window
          </p>
          <p className="mt-2 text-sm font-bold text-text">{data.payoutWindowLabel}</p>
          <p className="mt-2 text-[11px] leading-4 text-text-muted">
            Withdrawal requests reserve the requested amount immediately. Approved payouts are
            processed in Bookween&apos;s monthly payout window.
          </p>
        </section>

        <p className="mt-4 text-[11px] leading-4 text-text-muted">
          The amount shown as Available is calculated from the earnings ledger after pending
          periods, refunds and adjustments.
        </p>

        {error ? <p className="mt-3 text-xs text-error">{error}</p> : null}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-canvas px-4 py-3 md:static md:mt-8 md:border-0 md:bg-transparent md:px-0">
        <button
          type="button"
          onClick={submit}
          disabled={isSubmitting || available < minimum}
          className="h-12 w-full rounded-control bg-accent text-sm font-bold text-accent-contrast disabled:opacity-50 md:max-w-[343px]"
        >
          Request withdrawal
        </button>
      </div>
    </MobileMonetizationShell>
  );
}
