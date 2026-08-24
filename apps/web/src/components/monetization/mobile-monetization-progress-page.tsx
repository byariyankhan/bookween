"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BellIcon, ShieldCheckIcon } from "@/components/ui/icons";
import { MobileMonetizationShell } from "./mobile-monetization-shell";
import {
  isEligibleSummary,
  useMonetizationStatus,
  useMonetizationSummary,
} from "./use-monetization-summary";

// Step 2 of the founder's monetization flow: real progress toward the
// real thresholds (src/lib/earnings.ts). Three honest states, driven by
// real status + real numbers:
//   building  — below the thresholds; the bars are the whole story.
//   ready     — thresholds met, no application yet; Apply lives HERE
//               (the API refuses an application below the thresholds, so
//               this is the only moment Apply can succeed).
//   review    — a pending application exists; staff decide manually.
// Approved writers and non-writers never see this screen (routed by the
// effect below), and nothing renders until the status is known so no
// wrong state flashes mid-redirect. Back goes home — never back to the
// apply screen, which a pending applicant must not be able to revisit.
export function MobileMonetizationProgressPage() {
  const router = useRouter();
  const summary = useMonetizationSummary();
  const status = useMonetizationStatus();
  const [justApplied, setJustApplied] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!status) return;
    if (status.monetized || !status.isWriter) router.replace("/monetization");
  }, [router, status]);

  const isEligible = summary !== null && isEligibleSummary(summary);
  const isPending = status?.applicationStatus === "pending" || justApplied;
  const state: "building" | "ready" | "review" = isPending
    ? "review"
    : isEligible
      ? "ready"
      : "building";

  async function handleApply() {
    if (isApplying) return;
    setIsApplying(true);
    setError(null);
    const response = await fetch("/api/monetization/apply", { method: "POST" });
    setIsApplying(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn't submit — try again.");
      return;
    }
    setJustApplied(true);
  }

  function bar(current: number, target: number) {
    const percent = target > 0 ? Math.min(100, (current / target) * 100) : 0;
    return { percent: `${percent.toFixed(1)}%`, width: `${percent.toFixed(1)}%` };
  }

  const progress = summary
    ? [
        {
          label: "Followers",
          current: summary.followerCount.toLocaleString(),
          target: summary.minFollowers.toLocaleString(),
          ...bar(summary.followerCount, summary.minFollowers),
        },
        {
          label: "Qualified Views",
          current: summary.qualifiedViewsTotal.toLocaleString(),
          target: summary.minQualifiedViews.toLocaleString(),
          ...bar(summary.qualifiedViewsTotal, summary.minQualifiedViews),
        },
      ]
    : [];

  const copy = {
    building: {
      badge: "Building Eligibility",
      heading: "Your Path to Monetization",
      intro:
        "Keep publishing and growing your audience — this tracks your real progress toward the partner thresholds.",
      panelHeading: "Stay Tuned",
      panelBody:
        "Keep writing and sharing to grow your followers and qualified views — Apply unlocks the moment both bars fill up.",
    },
    ready: {
      badge: "Thresholds Met",
      heading: "You've Reached the Thresholds",
      intro: "You can now apply for monetization — our team reviews every application manually.",
      panelHeading: "You're Ready",
      panelBody: "Both thresholds met — hit Apply below to submit your application for review.",
    },
    review: {
      badge: "Under Review",
      heading: "Application Under Review",
      intro:
        "Your application is with our review team — you'll get a notification once it's approved.",
      panelHeading: "Under Review",
      panelBody:
        "Our team is reviewing your application manually. You'll be notified the moment it's decided.",
    },
  }[state];

  if (!status || status.monetized || !status.isWriter) {
    return <MobileMonetizationShell backHref="/" className="pb-10">{null}</MobileMonetizationShell>;
  }

  return (
    <MobileMonetizationShell backHref="/" className="pb-10">
      <div className="px-4 pt-6 md:px-0 md:pt-0">
        <section className="rounded-[16px] border border-border bg-surface px-5 py-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-gold/15 px-3 py-1 text-[11px] font-semibold text-gold">
            <span className="size-1.5 rounded-full bg-gold" aria-hidden="true" />
            {copy.badge}
          </span>
          <h2 className="mt-4 text-[19px] font-bold text-text">{copy.heading}</h2>
          <p className="mt-1 text-[13px] leading-[18px] text-text-muted">{copy.intro}</p>
        </section>

        <div className="mt-4 flex gap-3 rounded-card border border-border bg-surface px-3 py-3 text-left">
          <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          <p className="text-xs leading-4 text-text-muted">
            These are your real, live numbers. Applying requires both thresholds; approval is a
            manual review by our team.
          </p>
        </div>

        <section className="mt-6">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Your progress</h3>
          <div className="mt-6 overflow-hidden rounded-[16px] border border-border bg-surface px-4">
            {progress.length > 0 ? (
              progress.map((item, index) => (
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
              ))
            ) : (
              <p className="py-6 text-center text-sm text-text-muted">Loading your progress…</p>
            )}
          </div>
        </section>

        <section className="mt-6 flex gap-3 rounded-[16px] border border-border px-4 py-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/[0.12] text-accent" aria-hidden="true">
            <BellIcon className="size-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-text">{copy.panelHeading}</h3>
            <p className="mt-1 text-xs leading-4 text-text-muted">{copy.panelBody}</p>
          </div>
        </section>

        {state === "ready" && (
          <>
            {error && <p className="mt-4 text-center text-xs text-error">{error}</p>}
            <button
              type="button"
              disabled={isApplying}
              onClick={() => void handleApply()}
              className="mt-6 flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isApplying ? "Submitting…" : "Apply for Monetization"}
            </button>
          </>
        )}
      </div>
    </MobileMonetizationShell>
  );
}
