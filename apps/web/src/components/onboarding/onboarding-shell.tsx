import Link from "next/link";
import type { ReactNode } from "react";
import { AnimatedBookLogo } from "@/components/navigation/animated-book-logo";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { ONBOARDING_STEPS, type OnboardingStepKey } from "@/lib/onboarding";

// The frame all three onboarding screens sit in — mobile and desktop
// ("02 — Onboarding", 847:3).
//
// One component for both breakpoints, like AuthShell. The desktop frames
// are the mobile column at a wider measure and, exactly as in 01, they
// **drop the editorial left panel**: 269:169, 269:221 and 269:276 are each
// a single centred column on the canvas at 1920x1080. The panel's three
// modes of hand-written copy are deleted rather than left rendering at a
// width nobody draws.
//
// The measure is per step, because the frames size it to the content: the
// interests grid needs 884px to wrap sensibly, the language grid 764px,
// and the location form is two fields at 556px. Keyed off `step` rather
// than a fourth prop, so a screen cannot be given a width that disagrees
// with the frame it is built from.
const DESKTOP_MEASURE: Record<OnboardingStepKey, string> = {
  interests: "lg:max-w-[884px]",
  language: "lg:max-w-[764px]",
  location: "lg:max-w-[556px]",
};

export function OnboardingShell({
  step,
  heading,
  subtitle,
  backHref,
  children,
  action,
}: {
  step: OnboardingStepKey;
  heading: string;
  subtitle: string;
  // The step before this one. The first step has none — there is nowhere
  // to go back to, and the gate will not let anyone leave.
  backHref?: string;
  children: ReactNode;
  action: ReactNode;
}) {
  const index = ONBOARDING_STEPS.findIndex((entry) => entry.key === step);

  return (
    <main className="relative min-h-screen overflow-hidden bg-canvas text-text">
      {/* The same background decoration the auth screens carry, for the
          same reason and by the same instruction — the brand mark itself,
          aria-hidden inside the component, at a few percent opacity so it
          reads as texture. Onboarding is the screen immediately after
          sign-up, and the two should not look like different products. */}
      <AnimatedBookLogo className="pointer-events-none absolute -left-10 top-12 h-32 w-52 opacity-[0.06] lg:left-20 lg:top-24 lg:h-56 lg:w-80 lg:opacity-[0.04]" />
      <AnimatedBookLogo className="pointer-events-none absolute -bottom-4 -right-12 h-40 w-52 opacity-[0.05] lg:bottom-16 lg:right-20 lg:h-64 lg:w-96 lg:opacity-[0.035]" />

      {/* 16px, and no cap until md — the same fix the auth shell needed, and
          the same two measurements saying one thing: 375 - 24 - 24 is 327, so
          on the design frame the cap did nothing and on a 412px phone it left
          42px of dead margin down each side. Onboarding is the screen
          immediately after sign-up; the two must not disagree about how wide
          a phone is. */}
      <div className="relative z-10 flex min-h-screen flex-col px-4 py-6 lg:justify-center lg:py-16">
        <div
          className={`flex w-full flex-1 flex-col md:mx-auto md:max-w-[440px] lg:flex-none ${DESKTOP_MEASURE[step]}`}
        >
          {/* Back and step indicator sit at opposite ends of a phone's
              narrow column, which reads as one row. At the desktop measure
              — 884px on the interests step — the same rule strands the
              indicator alone at the far right, so at lg the two group at
              the left edge with everything else in the column. */}
          <div className="flex items-center justify-between lg:justify-start lg:gap-4">
            {backHref ? (
              <Link
                href={backHref}
                aria-label="Back to the previous step"
                className="flex size-7 items-center justify-center rounded-full text-text hover:bg-surface lg:size-11"
              >
                <ArrowLeftIcon className="size-5" />
              </Link>
            ) : (
              // The spacer only exists to hold the indicator at the right
              // edge under `justify-between`; at lg the row is left-aligned,
              // so on the first step it would just indent the indicator
              // past the column edge.
              <span className="size-7 lg:hidden" aria-hidden="true" />
            )}
            {/* The desktop frames draw no step indicator. Kept at both
                widths anyway: it is the only thing telling someone how much
                of a mandatory three-step gate is left, and showing it on a
                phone but not a laptop would be the same screen answering
                that question differently. */}
            <ol className="flex items-center gap-1.5" aria-label={`Step ${index + 1} of 3`}>
              {ONBOARDING_STEPS.map((entry, position) => (
                <li
                  key={entry.key}
                  aria-current={entry.key === step ? "step" : undefined}
                  className={`h-1.5 rounded-full transition-all ${
                    position === index
                      ? "w-6 bg-accent"
                      : position < index
                        ? "w-1.5 bg-accent"
                        : "w-1.5 bg-border"
                  }`}
                />
              ))}
            </ol>
          </div>

          <div className="mt-10 flex flex-1 flex-col lg:mt-8 lg:flex-none">
            <h1 className="text-[24px] font-bold leading-8 text-text">{heading}</h1>
            <p className="mt-2.5 text-sm leading-5 text-text-secondary">{subtitle}</p>

            <div className="mt-7 flex-1 lg:mt-[60px] lg:flex-none">{children}</div>

            {/* The action sits after the content and is pushed to the
                bottom on a short list, so it is in the same place on all
                three steps rather than wherever the content happens to
                end. At lg the frames put it directly under the content
                instead, so the sticky footer is mobile-only. */}
            <div className="sticky bottom-0 -mx-6 mt-8 bg-canvas px-6 pb-6 pt-4 lg:static lg:mx-0 lg:mt-[52px] lg:bg-transparent lg:px-0 lg:pb-0 lg:pt-0">
              {action}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
