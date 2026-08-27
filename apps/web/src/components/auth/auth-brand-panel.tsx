// The desktop auth/onboarding editorial panel, from the Figma
// desktop-sign-up / desktop-login / desktop-otp-verify /
// desktop-forgot-password frames (269:11/50/87/127): a 680px column —
// logo lockup, accent kicker, 30px headline, body copy, three bullets,
// and a muted footer line. Copy is per-mode; the structure never changes.
// Exported: AuthShell takes it as a required prop, so adding a mode here
// is what makes it available to a screen rather than a second string union
// somewhere else agreeing with this one by hand.
export type AuthPanelMode = "signup" | "login" | "verify" | "forgot";

const COPY: Record<
  AuthPanelMode,
  {
    kicker: string;
    headline: string;
    body: string;
    bullets: [string, string, string];
    footer: string;
  }
> = {
  signup: {
    kicker: "A CALMER PLACE TO THINK",
    headline: "Write for people who still value reading.",
    body: "Bookween is a text-first social publishing network built for depth, clarity, and trust. Follow verified voices, discover thoughtful writing, and be part of a space where words still carry weight.",
    bullets: ["Read beyond the scroll", "Follow verified minds", "Publish with credibility"],
    footer: "Every published voice on Bookween is reviewed through our verification system.",
  },
  login: {
    kicker: "WELCOME BACK TO BOOKWEEN",
    headline: "Return to ideas worth your time.",
    body: "Bookween is built for deeper reading, thoughtful writing, and voices you can trust. Continue where you left off, discover new perspectives, and stay connected to the people and ideas that matter to you.",
    bullets: ["Continue your reading", "Follow verified voices", "Save ideas worth returning to"],
    footer: "Built to respect your attention, not compete for it.",
  },
  verify: {
    kicker: "ONE LAST STEP",
    headline: "Confirm it's really you.",
    body: "A verified email keeps your account secure and your voice trusted. Enter the code we sent you and you're in — your reading and writing are waiting.",
    bullets: ["Keep your account secure", "Protect your published voice", "Get back to reading faster"],
    footer: "Every published voice on Bookween is reviewed through our verification system.",
  },
  forgot: {
    kicker: "LET'S GET YOU BACK IN",
    headline: "Ideas wait. Passwords shouldn't.",
    // No "link" here, deliberately: resets are a seven-digit code now
    // (founder, 2026-08-27), and this panel sits beside the screen that
    // asks for one. Copy promising a link would contradict the form.
    body: "Enter the email you signed up with and we'll send you a code to reset your password. Your library, your follows, and your drafts are exactly where you left them.",
    bullets: ["Reset with a code, not a link", "Your account stays protected", "Back to reading in minutes"],
    footer: "Built to respect your attention, not compete for it.",
  },
};

export function AuthBrandPanel({
  className = "",
  mode = "signup",
}: {
  className?: string;
  mode?: AuthPanelMode;
  // Back-compat: older call sites passed variant — both mapped onto the
  // one editorial design now.
  variant?: "standard" | "editorial";
}) {
  const copy = COPY[mode];

  return (
    <aside className={`bg-canvas ${className}`}>
      <div className="flex h-full min-h-screen w-full flex-col justify-between p-12">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-2xl bg-accent text-lg font-extrabold text-text">
              B
            </span>
            <span className="text-xl font-bold text-text">Bookween</span>
          </div>
          <div className="flex flex-col gap-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">{copy.kicker}</p>
            <h2 className="max-w-[460px] text-[30px] font-bold leading-[1.25] text-text">
              {copy.headline}
            </h2>
            <p className="max-w-[480px] text-sm leading-[1.6] text-text/60">{copy.body}</p>
            <ul className="mt-1 flex flex-col gap-2.5">
              {copy.bullets.map((bullet) => (
                <li key={bullet} className="flex items-center gap-2.5 text-sm text-text">
                  <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  {bullet}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="text-xs leading-normal text-text/40">{copy.footer}</p>
      </div>
    </aside>
  );
}
