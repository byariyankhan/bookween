"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, MonetizationIcon, ShieldCheckIcon } from "@/components/ui/icons";
import { MobileMonetizationShell } from "./mobile-monetization-shell";
import {
  isEligibleSummary,
  useMonetizationStatus,
  useMonetizationSummary,
} from "./use-monetization-summary";

// Step 1 of the founder's monetization flow: the writer sees the real
// criteria, and — founder's correction after live testing — Apply exists
// ONLY once both thresholds are met (the API refuses otherwise; below
// them the primary action is Track My Progress instead). A writer with a
// pending application can't come back here at all — they're routed to
// the progress screen. Already-monetized writers and non-writers never
// land here either (routed by /monetization); this page self-corrects if
// reached directly, and renders nothing until the status is known so no
// wrong screen flashes mid-redirect.
export function MobileMonetizationApplyPage() {
  const router = useRouter();
  const summary = useMonetizationSummary();
  const status = useMonetizationStatus();
  const [isApplying, setIsApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!status) return;
    if (status.monetized || !status.isWriter) router.replace("/monetization");
    else if (status.applicationStatus === "pending") router.replace("/monetization/progress");
  }, [router, status]);

  const isEligible = summary !== null && isEligibleSummary(summary);
  const shouldRender =
    status !== null &&
    status.isWriter &&
    !status.monetized &&
    status.applicationStatus !== "pending";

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
    router.push("/monetization/progress");
  }

  const criteria = [
    {
      title: `${(summary?.minFollowers ?? 1000).toLocaleString()}+ Followers`,
      description: "Grow your reader base to start monetizing",
      met: summary ? summary.followerCount >= summary.minFollowers : false,
      current: summary ? summary.followerCount.toLocaleString() : "—",
    },
    {
      title: `${(summary?.minQualifiedViews ?? 400000).toLocaleString()}+ Qualified Views`,
      description: "Reach milestones through high-quality writing",
      met: summary ? summary.qualifiedViewsTotal >= summary.minQualifiedViews : false,
      current: summary ? summary.qualifiedViewsTotal.toLocaleString() : "—",
    },
  ];

  // Nothing renders until the status is known — otherwise this screen
  // flashes for a frame or two while a redirect is in flight.
  if (!shouldRender) {
    return <MobileMonetizationShell backHref="/" className="pb-24">{null}</MobileMonetizationShell>;
  }

  return (
    <MobileMonetizationShell backHref="/" className="pb-24">
      <div className="px-4 pt-10 text-center md:px-0 md:pt-2">
        <div className="mx-auto flex size-[100px] items-center justify-center rounded-full border-2 border-accent bg-accent/[0.08] text-accent">
          <MonetizationIcon className="size-11" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h2 className="mt-10 text-[23px] font-bold leading-7 text-text">Start Earning on Bookween</h2>
        <p className="mx-auto mt-2 max-w-[330px] text-sm leading-5 text-text-muted">
          Share your stories, grow your audience, and unlock direct revenue streams from your published articles.
        </p>
      </div>

      <section className="mx-4 mt-6 border-t border-border pt-6 md:mx-0">
        <h3 className="text-left text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Eligibility criteria</h3>
        <div className="mt-3 space-y-3">
          {criteria.map((criterion) => (
            <div key={criterion.title} className="flex min-h-[59px] items-center gap-3 rounded-card border border-border px-4 py-3 text-left">
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full ${
                  criterion.met ? "bg-accent text-accent-contrast" : "bg-surface-hover text-text-muted"
                }`}
                aria-hidden="true"
              >
                <CheckIcon className="size-3.5" strokeWidth={2.25} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-text">{criterion.title}</span>
                <span className="mt-0.5 block text-xs leading-4 text-text-muted">{criterion.description}</span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-text-muted">
                {criterion.current}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-6 flex gap-3 rounded-card border border-border bg-surface px-3 py-3 text-left">
          <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          <p className="text-xs leading-4 text-text-muted">
            These numbers are your real, live stats. Apply unlocks once both thresholds are met —
            then our team reviews and approves your application manually.
          </p>
        </div>

        <p className="mt-4 text-center text-xs text-text-muted">
          Read the{" "}
          <Link
            href="/policies/monetization"
            className="font-medium text-accent underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-accent"
          >
            Monetization Policy
          </Link>{" "}
          for how earnings and payouts work.
        </p>
      </section>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-canvas px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 md:static md:mt-8 md:border-0 md:bg-transparent md:p-0">
        {error && <p className="pb-2 text-center text-xs text-error">{error}</p>}
        {isEligible ? (
          <button
            type="button"
            disabled={isApplying}
            onClick={() => void handleApply()}
            className="flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isApplying ? "Submitting…" : "Apply for Monetization"}
          </button>
        ) : (
          <Link
            href="/monetization/progress"
            className="flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover"
          >
            Track My Progress
          </Link>
        )}
      </div>
    </MobileMonetizationShell>
  );
}
