"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { XIcon } from "@/components/ui/icons";
import { formatUsdCents, parseUsdToCents } from "@/lib/currency";

// The writer's own membership control, built from the
// "membership-settings-popup mobile" Figma frame (453:4): a centered
// modal card with a monthly-price input, a Membership toggle (ON = readers
// see the card and can join at that price; OFF = it does not render for
// readers at all), and Cancel/Save. The frame labelled that toggle "No
// Membership"; it is positive here, because a negative toggle inverts what
// the switch position means and a writer with membership ON saw a control
// that looked switched off. Prices are in US dollars — the platform's canonical
// currency (src/lib/currency.ts). Deliberately no taka equivalent shown
// anywhere (founder's call: the site reads international from day one;
// the BDT conversion belongs only to the future bKash checkout step).
// Save persists through the partial-update PATCH /api/user/profile
// (`membershipPriceUsdCents`, writer-gated server-side; null = no
// membership).
export function MembershipSettingsSheet({
  initialPriceUsdCents,
  onClose,
}: {
  initialPriceUsdCents: number | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [price, setPrice] = useState(
    initialPriceUsdCents !== null ? formatUsdCents(initialPriceUsdCents).slice(1) : "",
  );
  // Tracked as "membership is ON", not "No Membership". The Figma frame
  // (453:4) labelled it negatively, and a negative toggle inverts what the
  // switch position means: with a price set, membership on, the control
  // read as switched OFF. Founder called it — the mark should be on when
  // the thing is on.
  const [membershipOn, setMembershipOn] = useState(initialPriceUsdCents !== null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedCents = parseUsdToCents(price);

  async function handleSave() {
    if (isSaving) return;
    if (membershipOn && (parsedCents === null || parsedCents < 100)) {
      setError("Set a monthly price of at least $1, or switch membership off.");
      return;
    }

    setIsSaving(true);
    setError(null);
    const response = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ membershipPriceUsdCents: membershipOn ? parsedCents : null }),
    });
    setIsSaving(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn't save — try again.");
      return;
    }
    router.refresh();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[230] flex items-center justify-center px-6">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/50" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Membership settings"
        className="relative flex w-full max-w-[340px] flex-col gap-5 rounded-[16px] border border-border bg-[#161B22] p-6 shadow-[0_8px_12px_rgb(0_0_0/0.5)]"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-text">Membership Settings</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex size-6 items-center justify-center rounded-[12px] text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            <XIcon className="size-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Typing a price is how a writer turns membership ON. The field
            used to be `disabled` whenever No Membership was on — which it
            is by default, for everyone who has never set a price — so the
            first thing a writer saw was a greyed-out box above a toggle
            whose name does not say "turn this off to set a price". It read
            as "custom pricing is not available". Now typing switches the
            toggle off for them; the toggle stays as the explicit way back
            to no membership. */}
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-semibold uppercase text-text-muted">Monthly Price</p>
          <label className="flex h-12 items-center gap-1 rounded-[8px] border border-border bg-chrome px-4">
            <span className="text-base font-semibold text-accent" aria-hidden="true">$</span>
            <input
              type="text"
              inputMode="decimal"
              value={price}
              onChange={(event) => {
                const next = event.target.value.replace(/[^0-9.]/g, "").slice(0, 7);
                setPrice(next);
                if (next.length > 0) setMembershipOn(true);
                setError(null);
              }}
              placeholder="0.99"
              aria-label="Monthly membership price in US dollars"
              className="min-w-0 flex-1 bg-transparent text-base font-medium text-text outline-none placeholder:text-text-muted"
            />
            <span className="text-base text-text-muted" aria-hidden="true">/mo</span>
          </label>
          <p className="text-xs leading-[1.4] text-text-muted">
            You choose the price. Minimum $1/month. This is also what unlocks publishing
            member-only articles.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-[8px] border border-border bg-chrome p-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-text">Membership</p>
            <p className="mt-1 text-xs leading-[1.4] text-text-muted">
              {membershipOn
                ? "Readers can join at this price, and you can publish member-only articles"
                : "Readers won't see a membership option on your profile"}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={membershipOn}
            aria-label="Membership"
            onClick={() => {
              setMembershipOn((current) => {
                // Switching membership off clears the price rather than
                // leaving a number in a field that no longer applies — the
                // two controls would otherwise disagree on screen about
                // what Save is going to do.
                if (current) setPrice("");
                return !current;
              });
              setError(null);
            }}
            className={`relative h-6 w-10 shrink-0 rounded-pill transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
              membershipOn ? "bg-accent" : "bg-[#3A4050]"
            }`}
          >
            <span
              className={`absolute top-0.5 size-5 rounded-full bg-white transition-[left] ${
                membershipOn ? "left-[18px]" : "left-0.5"
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {error && <p className="text-xs text-error">{error}</p>}

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-pill border border-border text-sm font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleSave()}
            className="btn-primary h-11 flex-1 rounded-pill text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>
      </section>
    </div>
  );
}
