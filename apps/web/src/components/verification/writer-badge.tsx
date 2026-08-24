import { CategoryBadgeIcon } from "./verification-badges";

// THE one inline writer badge, rendered beside a writer's name on every
// surface where a name appears (feed cards, article bylines, comments,
// search, messages, notifications, sidebars, friends…) — the founder's
// rule: the badge shows EVERYWHERE, and it must be this one shared
// component, never per-surface badge markup, so a badge change is one
// edit. `slug` keys the category icon; null/undefined (a reader, or a
// query that didn't resolve a role) renders nothing at all.
//
// Deliberately lightweight: icon + accessible label only. The full
// hover/tap explainer (label + meaning from the DB) stays on the profile
// page's CategoryBadge — repeating a data-backed popover on every card
// row would mean fetching category copy everywhere a name renders.
export function WriterBadge({
  slug,
  className = "size-3.5",
}: {
  slug: string | null | undefined;
  className?: string;
}) {
  if (!slug) return null;

  return (
    <span
      data-writer-badge={slug}
      aria-label="Verified publisher"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-accent text-white ${className}`}
    >
      <CategoryBadgeIcon slug={slug} className="size-[62%]" strokeWidth={2.5} aria-hidden="true" />
    </span>
  );
}
