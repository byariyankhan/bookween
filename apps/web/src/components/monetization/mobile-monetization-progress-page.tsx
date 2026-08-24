import Link from "next/link";
import { BellIcon, ShieldCheckIcon } from "@/components/ui/icons";
import { MobileMonetizationShell } from "./mobile-monetization-shell";

// Illustrative numbers only, matching /monetization/apply's own explicit
// "preview" framing — there's no real application/eligibility backend yet
// (see AI_HANDOFF.md), so these can't reflect anything about whoever is
// actually viewing this page. The disclaimer below is what keeps this from
// reading as a real status for a real application nobody submitted.
const progress = [
  { label: "Followers", current: "847", target: "1,000", percent: "84.7%", width: "84.7%" },
  { label: "Article Views", current: "312,450", target: "400,000", percent: "78.1%", width: "78.1%" },
];

export function MobileMonetizationProgressPage() {
  return (
    <MobileMonetizationShell backHref="/monetization" className="pb-10">
      <div className="px-4 pt-6">
        <section className="rounded-[16px] border border-border bg-surface px-5 py-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-gold/15 px-3 py-1 text-[11px] font-semibold text-gold">
            <span className="size-1.5 rounded-full bg-gold" aria-hidden="true" />
            Under Review
          </span>
          <h2 className="mt-4 text-[19px] font-bold text-text">Application Submitted</h2>
          <p className="mt-1 text-[13px] leading-[18px] text-text-muted">
            Our curation team is currently verifying your profile and audience stats to initiate your Partner Status.
          </p>
        </section>

        <div className="mt-4 flex gap-3 rounded-card border border-border bg-surface px-3 py-3 text-left">
          <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          <p className="text-xs leading-4 text-text-muted">
            This preview shows what the post-application screen will look like. No application has actually been
            submitted, and the figures below are illustrative — eligibility tracking will be available when the
            programme launches.
          </p>
        </div>

        <section className="mt-6">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Your progress</h3>
          <div className="mt-6 overflow-hidden rounded-[16px] border border-border bg-surface px-4">
            {progress.map((item, index) => (
              <div key={item.label} className={index === 0 ? "border-b border-border py-4" : "py-4"}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-semibold text-text">{item.label}</p>
                  <p className="text-sm font-semibold text-text">
                    {item.current} <span className="font-normal text-text-muted">/ {item.target}</span>
                  </p>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-pill bg-canvas">
                  <div className="h-full rounded-pill bg-accent" style={{ width: item.width }} />
                </div>
                <p className="mt-2 text-right text-[11px] font-medium text-accent">{item.percent} Complete</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6 flex gap-3 rounded-[16px] border border-border px-4 py-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/[0.12] text-accent" aria-hidden="true">
            <BellIcon className="size-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-text">Stay Tuned</h3>
            <p className="mt-1 text-xs leading-4 text-text-muted">
              You&apos;ll be notified once you&apos;re eligible. Keep writing and sharing to accelerate your verification milestones!
            </p>
          </div>
        </section>

        <Link
          href="/monetization"
          className="mt-6 flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover"
        >
          View Monetization
        </Link>
      </div>
    </MobileMonetizationShell>
  );
}
