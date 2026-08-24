"use client";

import { useEffect, useState } from "react";
import { LockIcon } from "@/components/ui/icons";
import { formatUsdCents } from "@/lib/currency";

// The reading paywall from the Figma "reading-paywall-popup mobile" frame
// (455:109): a non-member opening a members-only post from the feed reads
// normally for 5 seconds, then this appears and blocks further reading.
// There is deliberately no dismiss control (none in the design) — the only
// way forward is membership. The real gate is server-side regardless: the
// page under this popup only ever received the teaser blocks of the
// article, so removing the overlay with dev tools reveals nothing more.
const PAYWALL_DELAY_MS = 5000;

export function ReadingPaywallPopup({
  authorName,
  priceUsdCents,
}: {
  authorName: string;
  priceUsdCents: number | null;
}) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), PAYWALL_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-[240] flex items-center justify-center bg-black/60 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Members only"
        className="relative w-full max-w-[343px] rounded-[24px] border border-border bg-[#0c121c] p-6"
      >
        <span className="absolute -top-7 left-1/2 flex size-14 -translate-x-1/2 items-center justify-center rounded-full border-2 border-accent bg-[#0c121c] text-accent">
          <LockIcon className="size-6" aria-hidden="true" />
        </span>

        <div className="flex flex-col gap-2 pt-3 text-center">
          <h2 className="text-[22px] font-bold leading-tight text-text">
            This is a Members Only Post
          </h2>
          <p className="text-[13px] leading-5 text-text-muted">
            You&apos;ve been reading exclusive content by {authorName}. Become a member to continue
            reading and unlock all premium posts.
          </p>
        </div>

        <div className="my-5 border-t border-border" />

        <div className="flex flex-col items-center gap-0.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">
            Bookween Premium
          </p>
          <p className="text-[32px] font-bold leading-tight text-text">
            {priceUsdCents !== null ? formatUsdCents(priceUsdCents) : "$—"}
            <span className="text-[16px] font-normal text-text-muted"> / mo</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.alert("Memberships aren't available yet.")}
          title="Memberships aren't available yet"
          className="btn-primary mt-5 w-full rounded-[12px] py-3 text-[15px] font-bold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Become a Member
        </button>
      </div>
    </div>
  );
}
