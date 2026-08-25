import type { ReactNode } from "react";

// The desktop onboarding layout, from the Figma desktop-onboarding-*
// frames (269:169 / 269:221 / 269:276): a 680px editorial panel on the
// left (logo, accent kicker, 30px headline, body copy, three bullets, a
// muted footer line) and a centered 460px form card on the right (step
// dots 1-3, 36px title, subtitle, then whatever controls the step needs).
// Rendered md+ only — each step's mobile card stays untouched below md.
export function OnboardingDesktopShell({
  step,
  kicker,
  headline,
  body,
  bullets,
  footer,
  title,
  subtitle,
  children,
}: {
  step: 1 | 2 | 3;
  kicker: string;
  headline: string;
  body: string;
  bullets: [string, string, string];
  footer: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="hidden min-h-screen bg-canvas text-text md:flex">
      <div className="flex w-[42%] max-w-[680px] flex-col justify-between border-r border-border p-12">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-2xl bg-accent text-lg font-extrabold text-text">
              B
            </span>
            <span className="text-xl font-bold">Bookween</span>
          </div>
          <div className="flex flex-col gap-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">{kicker}</p>
            <h2 className="max-w-[440px] text-[30px] font-bold leading-[1.25] text-text">{headline}</h2>
            <p className="max-w-[460px] text-sm leading-[1.6] text-text-muted">{body}</p>
            <ul className="mt-1 flex flex-col gap-2.5">
              {bullets.map((bullet) => (
                <li key={bullet} className="flex items-center gap-2.5 text-sm text-text">
                  <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  {bullet}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="text-[13px] leading-normal text-text/40">{footer}</p>
      </div>

      <div className="flex min-w-0 flex-1 items-center justify-center p-10 xl:p-20">
        <div className="flex w-full max-w-[460px] flex-col gap-8">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3" aria-label={`Step ${step} of 3`}>
              {[1, 2, 3].map((dot) => (
                <span
                  key={dot}
                  className={
                    dot === step
                      ? "h-2 w-6 rounded bg-accent"
                      : "size-2 rounded bg-text/[0.12]"
                  }
                  aria-hidden="true"
                />
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="text-4xl font-bold leading-[1.2] text-text">{title}</h1>
              <p className="text-[15px] text-text/60">{subtitle}</p>
            </div>
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
