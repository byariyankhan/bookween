import { MobileMonetizationShell } from "./mobile-monetization-shell";

// 09.02 Bookween Rewards. There is no join and nothing to opt into
// (founder's rule, 2026-09-01): every Verified Publisher is in Bookween
// Rewards automatically — verification WAS the application. This screen
// only explains what the program values; the button and the joined/eligible
// split it used to carry are gone with the opt-in itself.
//
// The last bullet is the important one and it is deliberate: the weighting
// is not published, so that the system cannot be farmed. Saying that plainly
// is better than implying a formula exists and hiding it — writers can tell
// the difference, and a vague hint would only invite reverse-engineering.
const SIGNALS = [
  {
    title: "Verified Publisher",
    body: "Your professional or creative standing is verified.",
  },
  {
    title: "Account in good standing",
    body: "No active serious policy or integrity restrictions.",
  },
  {
    title: "Original published work",
    body: "Rewards are designed for genuine, original contributions.",
  },
  {
    title: "Meaningful readership",
    body: "Quality reading signals matter more than raw reach.",
  },
  {
    title: "Quality over a public formula",
    body: "Rewards use multiple reading-quality, originality and anti-abuse signals. Exact weighting is not published so the system stays difficult to game.",
    isNote: true,
  },
];

export function BookweenRewards() {
  return (
    <MobileMonetizationShell backHref="/monetization" title="Bookween Rewards" className="pb-28">
      <div className="px-4 pt-5 md:px-0 md:pt-0">
        <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-accent-bright">
          ✓ You&apos;re in
        </span>

        <h2 className="mt-3 text-[27px] font-extrabold leading-8 text-text">
          Reward thoughtful writing
        </h2>
        <p className="mt-3 text-sm leading-5 text-text-muted">
          Bookween Rewards recognizes writing that creates meaningful reading and contributes
          real value to the platform. As a Verified Publisher you&apos;re part of it
          automatically — there is nothing to join.
        </p>

        <p className="mt-7 text-xs font-bold uppercase tracking-[1px] text-text-muted">
          What Bookween values
        </p>

        <ul className="mt-3 space-y-3">
          {SIGNALS.map((signal) => (
            <li
              key={signal.title}
              className="rounded-card border border-border bg-canvas px-4 py-3"
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 text-sm ${signal.isNote ? "text-text-muted" : "text-accent-bright"}`}
                >
                  {signal.isNote ? "i" : "✓"}
                </span>
                <div>
                  <p className="text-sm font-semibold text-text">{signal.title}</p>
                  <p className="mt-1 text-xs leading-4 text-text-muted">{signal.body}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-canvas px-4 py-3 md:static md:mt-8 md:border-0 md:bg-transparent md:px-0">
        <p className="py-3 text-center text-xs text-text-muted md:text-left">
          Rewards appear in your earnings when a run includes you.
        </p>
      </div>
    </MobileMonetizationShell>
  );
}
