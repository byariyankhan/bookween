import Link from "next/link";

// One-time nudge for signed-in readers who have no reading languages set
// (accounts older than the required-language onboarding). Until they
// answer, the feed shows all languages — never a silent guess — and this
// banner is the honest explanation plus the fix. It disappears on its own
// the moment profile.languages is non-empty (the page stops rendering it).
export function LanguagePromptBanner() {
  return (
    <div className="mb-4 flex flex-col gap-3 rounded-card border border-accent/30 bg-accent/[0.08] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-semibold text-text">Which languages do you read?</p>
        <p className="mt-0.5 text-xs text-text-muted">
          Pick your reading languages and your feed will only show articles you can actually read.
        </p>
      </div>
      <Link
        href="/onboarding/language"
        className="btn-primary inline-flex h-9 shrink-0 items-center justify-center rounded-pill px-4 text-[13px] font-semibold text-accent-contrast"
      >
        Choose languages
      </Link>
    </div>
  );
}
