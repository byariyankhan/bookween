"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  SCREEN_CARD,
  SCREEN_DANGER,
  SCREEN_ROW,
  SCREEN_ROW_LABEL,
  SCREEN_ROW_VALUE,
  SCREEN_SECONDARY,
} from "@/components/ui/screen-styles";
import { formatUsdCents } from "@/lib/currency";

// 08.11 Cancel Membership Confirmation (664:2). Three facts, then the two
// buttons, and the frame's own destructive treatment on the one that ends
// something — the same red-on-red the file uses for Delete series (663:85),
// not the accent green some other frames put on a destructive action.
export function CancelMembership({
  membershipId,
  writerName,
  writerCode,
  priceUsdCents,
  accessUntil,
}: {
  membershipId: string;
  writerName: string;
  writerCode: string;
  priceUsdCents: number;
  // Formatted server-side, or null when no billing period exists yet.
  accessUntil: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/memberships/${membershipId}/cancel`, { method: "POST" });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn't cancel that — try again.");
      setBusy(false);
      return;
    }
    router.push(`/memberships/${writerCode}`);
    router.refresh();
  }

  return (
    <>
      <div className={SCREEN_CARD}>
        <div className={SCREEN_ROW}>
          <span className={SCREEN_ROW_LABEL}>Writer</span>
          <span className={SCREEN_ROW_VALUE}>{writerName}</span>
        </div>
        <div className={SCREEN_ROW}>
          <span className={SCREEN_ROW_LABEL}>Current price</span>
          <span className="text-xs font-semibold text-accent-soft">
            {formatUsdCents(priceUsdCents)}/month
          </span>
        </div>
        <div className={SCREEN_ROW}>
          <span className={SCREEN_ROW_LABEL}>Access until</span>
          {/* Nothing has been billed, so there is no paid period to name.
              The frame's date would be the only unverifiable thing on a
              screen whose whole job is telling someone what they keep. */}
          <span className={SCREEN_ROW_VALUE}>{accessUntil ?? "End of your paid period"}</span>
        </div>
        <p className="text-xs leading-[18px] text-text-muted">
          Canceling stops future renewals. It does not refund the current paid period
          automatically.
        </p>
      </div>

      {error && <p className="text-[13px] text-error">{error}</p>}

      <button type="button" disabled={busy} onClick={() => void cancel()} className={SCREEN_DANGER}>
        {busy ? "Canceling…" : "Cancel membership"}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => router.push(`/memberships/${writerCode}`)}
        className={SCREEN_SECONDARY}
      >
        Keep membership
      </button>
    </>
  );
}
