"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDownIcon, ShieldCheckIcon } from "@/components/ui/icons";
import { MobileMonetizationShell } from "./mobile-monetization-shell";

// Honest, not illustrative — unlike /monetization/apply and /progress
// (which explicitly disclaim their example numbers as a UI preview), a
// wrong balance here is the one place in this preview a real user could
// mistake for actual money. No monetization/payout backend exists yet
// (see AI_HANDOFF.md), so this is always $0 rather than a plausible-looking
// fake figure someone might actually try to withdraw.
const availableBalance = "0.00";

export function MobileWithdrawBankDetailsPage() {
  const router = useRouter();
  const [amount, setAmount] = useState(availableBalance);
  const [accountHolder, setAccountHolder] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [routingCode, setRoutingCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const readyToConfirm = Boolean(
    Number(amount.replace(/,/g, "")) > 0 && accountHolder.trim() && bankName && accountNumber.trim() && routingCode.trim(),
  );

  function submitWithdrawal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!readyToConfirm) {
      setMessage("Complete every bank detail before confirming your withdrawal.");
      return;
    }

    router.push("/monetization/withdraw/processing");
  }

  return (
    <MobileMonetizationShell backHref="/monetization" title="Withdraw Funds" className="pb-24">
      <form onSubmit={submitWithdrawal} className="px-4 pt-5">
        <section className="rounded-[14px] border border-border bg-surface px-4 py-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-text-muted">Available balance</p>
          <p className="mt-1 text-[29px] font-bold leading-9 text-text">${availableBalance}</p>
        </section>

        <div className="mt-4 flex gap-3 rounded-card border border-border bg-surface px-3 py-3 text-left">
          <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          <p className="text-xs leading-4 text-text-muted">
            This preview shows what withdrawing funds will look like. There&apos;s no real balance or payout system
            yet, so this form can&apos;t send money — it exists to show the intended screen.
          </p>
        </div>

        <label className="mt-6 block text-[13px] font-semibold text-body" htmlFor="withdrawal-amount">Withdrawal Amount</label>
        <div className="relative mt-2">
          <input
            id="withdrawal-amount"
            inputMode="decimal"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setMessage(null);
            }}
            className="h-[50px] w-full rounded-control border border-accent bg-input px-4 pr-24 text-[17px] font-semibold text-text outline-none focus:ring-1 focus:ring-accent"
          />
          <button
            type="button"
            onClick={() => {
              setAmount(availableBalance);
              setMessage(null);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold uppercase text-accent focus-visible:ring-2 focus-visible:ring-accent"
          >
            All funds
          </button>
        </div>

        <div className="mt-6 border-t border-border pt-6">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Bank account details</h2>

          <Field label="Account Holder Name" htmlFor="account-holder">
            <input
              id="account-holder"
              value={accountHolder}
              onChange={(event) => {
                setAccountHolder(event.target.value);
                setMessage(null);
              }}
              placeholder="John Doe"
              autoComplete="name"
              className="bank-input"
            />
          </Field>

          <Field label="Bank Name" htmlFor="bank-name">
            <span className="relative block">
              <select
                id="bank-name"
                value={bankName}
                onChange={(event) => {
                  setBankName(event.target.value);
                  setMessage(null);
                }}
                className={`bank-input appearance-none pr-10 ${bankName ? "text-text" : "text-text-muted"}`}
              >
                <option value="" disabled>Select or enter bank name</option>
                <option>BRAC Bank</option>
                <option>City Bank</option>
                <option>Dutch-Bangla Bank</option>
                <option>Eastern Bank</option>
                <option>Other Bank</option>
              </select>
              <ChevronDownIcon className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            </span>
          </Field>

          <Field label="Account Number" htmlFor="account-number">
            <input
              id="account-number"
              value={accountNumber}
              onChange={(event) => {
                setAccountNumber(event.target.value);
                setMessage(null);
              }}
              placeholder="Enter your account number"
              inputMode="numeric"
              autoComplete="off"
              className="bank-input"
            />
          </Field>

          <Field label="Routing Number / SWIFT Code" htmlFor="routing-code">
            <input
              id="routing-code"
              value={routingCode}
              onChange={(event) => {
                setRoutingCode(event.target.value);
                setMessage(null);
              }}
              placeholder="9-digit Routing Number or SWIFT BIC"
              autoComplete="off"
              className="bank-input"
            />
          </Field>
        </div>

        {message && <p role="status" className="mt-3 text-xs text-text-muted">{message}</p>}

        <div className="fixed inset-x-0 bottom-0 border-t border-border bg-canvas px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            Confirm Withdrawal
          </button>
        </div>
      </form>
    </MobileMonetizationShell>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <label className="mt-4 block text-[13px] font-semibold text-body" htmlFor={htmlFor}>
      {label}
      <span className="mt-2 block [&_.bank-input]:h-[48px] [&_.bank-input]:w-full [&_.bank-input]:rounded-control [&_.bank-input]:border [&_.bank-input]:border-border [&_.bank-input]:bg-input [&_.bank-input]:px-4 [&_.bank-input]:text-[13px] [&_.bank-input]:outline-none [&_.bank-input]:placeholder:text-text-muted [&_.bank-input]:focus:border-accent">
        {children}
      </span>
    </label>
  );
}
