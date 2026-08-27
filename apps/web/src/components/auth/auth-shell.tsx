import type { ReactNode } from "react";
import { AuthBrandPanel, type AuthPanelMode } from "@/components/auth/auth-brand-panel";
import { OpenBookIcon } from "@/components/ui/icons";

// The frame every auth screen sits in (Figma "01 — Authentication", 641:2).
//
// All ten screens share it exactly: near-black canvas, the brand lockup, a
// heading, a sentence of copy, then whatever that screen asks for. Building
// it once is what keeps the ten from drifting apart — the previous set had
// already grown three different heading sizes between login, the OTP screen
// and password reset.
//
// One component for both breakpoints, not two trees (docs/design/RESPONSIVE_RULES.md).
// The mobile frames are the column; at lg the editorial panel joins it on
// the left, which is a wider view of the same screen rather than a different
// one. A screen cannot ship on mobile and be forgotten on desktop, because
// there is only the one place to add it.
//
// The mobile frames also carry a decorative background (two faint book
// outlines in opposite corners, node 237:73). It is NOT here: the export
// could not be fetched from this environment, and redrawing a designer's
// artwork by hand produces something that is nearly right, which is worse
// than absent. See the note in DESIGN_HANDOFF.md for what to commit.
export function AuthShell({
  panel,
  heading,
  subtitle,
  children,
  footer,
}: {
  // Which editorial copy the desktop panel carries. Every auth screen names
  // one, so the lg layout can never be half-built.
  panel: AuthPanelMode;
  heading: string;
  // Optional: the login screen has one line, the OTP screens have two, and
  // 01.07 (success) has no heading copy at all.
  subtitle?: ReactNode;
  children: ReactNode;
  // Sits under the primary action — "Back to Sign Up", "Don't have an
  // account?", and so on.
  footer?: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-canvas text-text lg:grid lg:grid-cols-[minmax(0,680px)_minmax(0,1fr)]">
      <AuthBrandPanel className="hidden lg:block" mode={panel} />

      <div className="flex min-h-screen flex-col justify-center px-6 py-8 lg:border-l lg:border-border lg:px-20">
        <div className="mx-auto flex w-full max-w-[327px] flex-col gap-3 md:max-w-[400px]">
          <div className="flex items-start gap-2 lg:hidden">
            <OpenBookIcon className="size-5 shrink-0 text-accent" aria-hidden="true" />
            <span className="text-[20px] font-bold leading-none text-text">Bookween</span>
          </div>

          <h1 className="text-[20px] font-bold leading-7 text-text lg:text-[26px] lg:leading-8">
            {heading}
          </h1>
          {subtitle ? (
            <p className="text-sm leading-5 text-text-secondary">{subtitle}</p>
          ) : null}

          {children}

          {footer ? <div className="flex justify-center">{footer}</div> : null}
        </div>
      </div>
    </main>
  );
}
