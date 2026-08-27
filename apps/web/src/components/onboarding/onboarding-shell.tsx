import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { ONBOARDING_STEPS, type OnboardingStepKey } from "@/lib/onboarding";

// The frame all three onboarding screens sit in (Figma "02 — Onboarding").
//
// One component for both breakpoints, like AuthShell — the mobile frames
// are the column, and at lg the editorial panel joins it on the left. What
// this replaced was a mobile card and a separate desktop shell rendered
// side by side, each with its own copy of the heading, the spacing and the
// action button, which is how the two came to disagree about which step
// said what.
const PANEL: Record<
  OnboardingStepKey,
  { kicker: string; headline: string; body: string; bullets: [string, string, string]; footer: string }
> = {
  interests: {
    kicker: "YOUR READING STARTS HERE",
    headline: "Tell Bookween what deserves your attention.",
    body: "Your interests help shape what you discover on Bookween. Choose the subjects you genuinely care about, and we'll use them to build a more relevant reading experience from the very beginning.",
    bullets: [
      "Discover writing that matches your interests",
      "Find verified voices worth following",
      "Build a feed with less noise and more relevance",
    ],
    footer: "Your feed should reflect your curiosity, not compete for your attention.",
  },
  language: {
    kicker: "READ IN YOUR LANGUAGE",
    headline: "Ideas should never be limited by language.",
    body: "Bookween is built for readers and writers across cultures. Choose the languages you understand, and we'll use them to shape the articles, voices, and perspectives you discover.",
    bullets: [
      "Read in the languages you know",
      "Discover voices from different cultures",
      "Personalize your reading experience",
    ],
    footer: "Different languages. Shared ideas.",
  },
  location: {
    kicker: "ROOTED IN PLACE",
    headline: "Where you are shapes what you discover.",
    body: "Your location helps Bookween surface writing, people, and perspectives that are more relevant to where you live, without limiting you to your region.",
    bullets: [
      "Discover voices from your region",
      "Find locally relevant writing",
      "Stay connected to the wider world",
    ],
    footer: "Local context. Global perspective.",
  },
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
  const panel = PANEL[step];
  const index = ONBOARDING_STEPS.findIndex((entry) => entry.key === step);

  return (
    <main className="min-h-screen bg-canvas text-text lg:grid lg:grid-cols-[minmax(0,680px)_minmax(0,1fr)]">
      <aside className="hidden bg-canvas lg:block">
        <div className="flex h-full min-h-screen w-full flex-col justify-between p-12">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-2xl bg-accent text-lg font-extrabold text-text">
                B
              </span>
              <span className="text-xl font-bold text-text">Bookween</span>
            </div>
            <div className="flex flex-col gap-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                {panel.kicker}
              </p>
              <h2 className="max-w-[460px] text-[30px] font-bold leading-[1.25] text-text">
                {panel.headline}
              </h2>
              <p className="max-w-[480px] text-sm leading-[1.6] text-text-secondary">{panel.body}</p>
              <ul className="mt-1 flex flex-col gap-2.5">
                {panel.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-center gap-2.5 text-sm text-text">
                    <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-xs leading-normal text-text-muted">{panel.footer}</p>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col px-6 py-6 lg:border-l lg:border-border lg:px-20 lg:py-10">
        <div className="mx-auto flex w-full max-w-[327px] flex-1 flex-col md:max-w-[440px]">
          <div className="flex items-center justify-between">
            {backHref ? (
              <Link
                href={backHref}
                aria-label="Back to the previous step"
                className="flex size-7 items-center justify-center rounded-full text-text hover:bg-surface"
              >
                <ArrowLeftIcon className="size-5" />
              </Link>
            ) : (
              <span className="size-7" aria-hidden="true" />
            )}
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

          <div className="mt-10 flex flex-1 flex-col lg:mt-6">
            <h1 className="text-[24px] font-bold leading-7 text-text lg:text-[28px] lg:leading-9">
              {heading}
            </h1>
            <p className="mt-3 text-sm leading-5 text-text-secondary">{subtitle}</p>

            <div className="mt-7 flex-1">{children}</div>

            {/* The action sits after the content and is pushed to the
                bottom on a short list, so it is in the same place on all
                three steps rather than wherever the content happens to
                end. */}
            <div className="sticky bottom-0 -mx-6 mt-8 bg-canvas px-6 pb-6 pt-4 lg:static lg:mx-0 lg:px-0 lg:pb-0">
              {action}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
