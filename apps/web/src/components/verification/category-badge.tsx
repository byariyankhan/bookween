"use client";

import { useState } from "react";
import { CategoryBadgeIcon } from "./verification-badges";

// The category-specific verification badge that sits beside a verified
// writer's name — the founder's model: meaning comes from the icon shape
// (pen nib for Author, scales for Lawyer…), never a generic check.
// Tapping it opens a small explainer: the public label, what the
// verification means, and the standing verification-is-not-endorsement
// line. `label`/`meaning` come from the DB-managed category row.
export function CategoryBadge({
  slug,
  label,
  meaning,
}: {
  slug: string;
  label: string;
  meaning: string;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={label}
        onClick={() => setIsOpen(true)}
        className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-accent text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
      >
        <CategoryBadgeIcon slug={slug} className="size-[11px]" strokeWidth={2.5} aria-hidden="true" />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[230] flex items-center justify-center px-6">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 bg-black/50"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className="relative flex w-full max-w-[320px] flex-col items-center gap-4 rounded-[20px] border border-border bg-surface px-6 py-7 text-center"
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-accent text-white">
              <CategoryBadgeIcon slug={slug} className="size-6" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-text">{label}</h2>
            <p className="text-[13px] leading-5 text-text-muted">{meaning}</p>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="mt-1 rounded-pill border border-border px-5 py-2 text-sm font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
            >
              Close
            </button>
          </section>
        </div>
      )}
    </>
  );
}
