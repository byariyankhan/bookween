"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { MobileMonetizationShell } from "./mobile-monetization-shell";

// 09.01.01 Monetization Gate — Non-Verified State (596:62). What a reader
// sees at Monetization.
//
// It explains both ways to earn before asking for anything, because the
// point is to show what verification is FOR — a bare "you are not verified"
// tells someone they have been refused without telling them what they were
// refused from.
export function NonPublisherGate() {
  const router = useRouter();

  return (
    <MobileMonetizationShell backHref="/settings" title="Earnings">
      <div className="px-4 pt-8 md:px-0 md:pt-0">
        <h2 className="text-2xl font-extrabold leading-8 text-text">
          Earnings are for verified publishers
        </h2>
        <p className="mt-3 text-sm leading-5 text-text-muted">
          Publishing on Bookween is earned, and so is earning from it. Once you&apos;re verified
          in a Bookween category, both of these open up.
        </p>

        <section className="mt-6 space-y-3">
          <Method
            glyph="M"
            title="Memberships"
            body="Set your own monthly price. Readers who join support your work directly."
          />
          <Method
            glyph="★"
            title="Bookween Rewards"
            body="Quality-based rewards for writing people genuinely read and value."
          />
        </section>

        <div className="mt-8 space-y-3">
          <Link
            href="/verify-author"
            className="flex h-12 w-full items-center justify-center rounded-control bg-accent text-sm font-bold text-accent-contrast md:max-w-[343px]"
          >
            Apply for Verification
          </Link>
          <button
            type="button"
            onClick={() => router.back()}
            className="h-12 w-full rounded-control border border-border text-sm font-semibold text-text md:max-w-[343px]"
          >
            Not Now
          </button>
        </div>
      </div>
    </MobileMonetizationShell>
  );
}

function Method({ glyph, title, body }: { glyph: string; title: string; body: string }) {
  return (
    <div className="flex items-start gap-3 rounded-card border border-border bg-canvas px-4 py-4">
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-card bg-surface text-[19px] font-bold text-accent-bright"
      >
        {glyph}
      </span>
      <div>
        <p className="text-base font-bold text-text">{title}</p>
        <p className="mt-1 text-xs leading-[17px] text-text-muted">{body}</p>
      </div>
    </div>
  );
}
