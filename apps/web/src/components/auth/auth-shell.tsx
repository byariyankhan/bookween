import type { ReactNode } from "react";
import { AnimatedBookLogo } from "@/components/navigation/animated-book-logo";

// The frame every auth screen sits in — mobile 641:2, desktop 847:2.
//
// All ten screens share it exactly: near-black canvas, the brand lockup, a
// heading, a sentence of copy, then whatever that screen asks for. Building
// it once is what keeps the ten from drifting apart — the previous set had
// already grown three different heading sizes between login, the OTP screen
// and password reset.
//
// One component for both breakpoints, not two trees (docs/design/RESPONSIVE_RULES.md).
// The desktop frames are the mobile column at a wider measure: every one of
// the ten is a centred column on the canvas at 1920x1080, 496px wide (656px
// for sign-up, whose name and date-of-birth rows are two and three controls
// wide). There is no editorial panel beside it — the desktop frames drop it
// entirely, so auth-brand-panel.tsx and its per-mode copy are deleted rather
// than left rendering at a width nobody draws.
//
// Children are direct flex items of the column, not wrapped: 01.09 passes a
// card, an error line and a button as three siblings and relies on this
// column's own gap to space them.
export function AuthShell({
  heading,
  subtitle,
  children,
  footer,
  wide = false,
}: {
  heading: string;
  // Optional: the login screen has one line, the OTP screens have two, and
  // 01.07 (success) has no heading copy at all.
  subtitle?: ReactNode;
  children: ReactNode;
  // Sits under the primary action — "Back to Sign Up", "Don't have an
  // account?", and so on.
  footer?: ReactNode;
  // Sign-up only (01.02). Its NAME and DATE OF BIRTH rows cannot hold two
  // and three controls at the 496px measure without the fields becoming
  // unreadably narrow.
  wide?: boolean;
}) {
  return (
    // px-4, and the column below has NO max-width until sm.
    //
    // It had px-6 and max-w-[327px], which are the same thing said twice:
    // 375 - 24 - 24 is 327, so on the 375px frame the cap did nothing and on
    // every real phone it did. A 412px device drew the same 327px column with
    // 42px of dead margin down each side, and a 360px one got 24px gutters
    // where the founder's rule is 16. Mobile is fluid: one small, consistent
    // gutter and a column that is simply the rest of the screen.
    <main className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-canvas px-4 py-8 text-text">
      {/* The decoration is two open books, drawn with the brand mark itself —
          the same animated logo the navbar carries, the founder's call: "bg
          তে mobile এর মতই আমাদের এনিমেটেট আইকন ইউজ করবা". Each is aria-hidden
          and sits behind the column at a few percent opacity, so it reads as
          texture rather than a second thing on the page. */}
      <AnimatedBookLogo className="pointer-events-none absolute -left-10 top-12 h-32 w-52 opacity-[0.06] lg:left-24 lg:top-24 lg:h-56 lg:w-80 lg:opacity-[0.04]" />
      <AnimatedBookLogo className="pointer-events-none absolute -bottom-4 -right-12 h-40 w-52 opacity-[0.05] lg:bottom-16 lg:right-24 lg:h-64 lg:w-96 lg:opacity-[0.035]" />

      {/* Fluid to the screen on a phone; a fixed measure only from sm, where
          there is room for one. The old md:max-w-[400px] step was a third
          width nobody asked for, between the phone's and the desktop's. */}
      <div
        className={`relative z-10 flex w-full flex-col gap-3 sm:mx-auto lg:gap-4 ${
          wide ? "sm:max-w-[656px]" : "sm:max-w-[496px]"
        }`}
      >
        <div className="flex items-center gap-0">
          <AnimatedBookLogo className="-ml-2 h-7 w-9 lg:-ml-3 lg:h-9 lg:w-12" />
          <span className="text-[20px] font-bold leading-none text-text">Bookween</span>
        </div>

        <h1 className="text-[20px] font-bold leading-7 text-text lg:mt-3 lg:text-[30px] lg:leading-9">
          {heading}
        </h1>
        {subtitle ? (
          <p className="text-sm leading-5 text-text-secondary lg:text-[15px] lg:leading-[22px]">
            {subtitle}
          </p>
        ) : null}

        {children}

        {footer ? <div className="flex justify-center">{footer}</div> : null}
      </div>
    </main>
  );
}
