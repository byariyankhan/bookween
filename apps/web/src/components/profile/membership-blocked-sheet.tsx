"use client";

import { useRouter } from "next/navigation";
import { LockIcon } from "@/components/ui/icons";
import {
  isEligibleSummary,
  useMonetizationSummary,
} from "@/components/monetization/use-monetization-summary";

// The Figma "membership-blocked-popup mobile" frame (488:4): what a
// writer who ISN'T an approved monetized publisher sees when tapping
// their membership card — instead of a settings sheet whose Save would
// just 403. The criteria rows are the caller's real, live numbers (same
// summary endpoint the monetization screens use), shown as ✓/✗ against
// the real thresholds. The membership PATCH stays independently gated
// server-side on profile.monetizedAt regardless of this popup.
export function MembershipBlockedSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const summary = useMonetizationSummary();

  const criteria = summary
    ? [
        {
          label: `${summary.minFollowers.toLocaleString("en-US")}+ Followers`,
          met: summary.followerCount >= summary.minFollowers,
        },
        {
          label: `${summary.minQualifiedViews.toLocaleString("en-US")}+ Qualified Views`,
          met: summary.qualifiedViewsTotal >= summary.minQualifiedViews,
        },
      ]
    : [];
  const thresholdsMet = summary !== null && isEligibleSummary(summary);

  return (
    <div className="fixed inset-0 z-[230] flex items-center justify-center px-5">
      <button type="button" aria-label="Dismiss" onClick={onClose} className="absolute inset-0 bg-black/50" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Membership requires monetization"
        className="relative flex w-full max-w-[335px] flex-col items-center gap-6 rounded-[24px] border border-border bg-[#141b2d] px-6 pb-7 pt-8 shadow-[0_16px_16px_rgb(0_0_0/0.25)]"
      >
        <span className="flex size-16 items-center justify-center rounded-full bg-accent/10 text-accent">
          <LockIcon className="size-7" aria-hidden="true" />
        </span>

        <div className="flex flex-col gap-3 text-center">
          <h2 className="text-[18px] font-bold leading-[1.4] text-text">
            Membership Requires Monetization
          </h2>
          <p className="text-[13px] leading-[1.5] text-text-muted">
            To offer membership subscriptions to your readers, you need to be a verified monetized
            publisher on Bookween. Complete the monetization eligibility criteria first, then you
            can set up memberships.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2.5 rounded-[12px] border border-text-muted/15 bg-chrome p-3.5">
          <p className="text-[11px] font-semibold uppercase text-text-muted">
            {thresholdsMet ? "Eligibility Requirements" : "Unmet Eligibility Requirements"}
          </p>
          <div className="flex flex-col gap-2">
            {criteria.length > 0 ? (
              criteria.map((criterion) => (
                <div key={criterion.label} className="flex items-center gap-2">
                  <span
                    className={`text-sm font-bold ${criterion.met ? "text-accent" : "text-[#ff6b6b]"}`}
                    aria-hidden="true"
                  >
                    {criterion.met ? "✓" : "✗"}
                  </span>
                  <p className="min-w-0 flex-1 text-[13px] font-medium text-text-muted">
                    {criterion.label}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-text-muted">Loading your numbers…</p>
            )}
          </div>
          {thresholdsMet && (
            <p className="text-xs leading-4 text-text-muted">
              Thresholds met — apply for monetization and our team will review your application.
            </p>
          )}
        </div>

        <div className="flex w-full flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/monetization")}
            className="btn-primary w-full rounded-[14px] py-3.5 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            Check Monetization Status
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2 text-sm font-medium text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            Dismiss
          </button>
        </div>
      </section>
    </div>
  );
}
