"use client";

import { useState } from "react";
import { CategoryBadgeIcon } from "./verification-badges";

// The category-specific verification badge that sits beside a verified
// writer's name — the founder's model: meaning comes from the icon shape
// (pen nib for Author, scales for Lawyer…), never a generic check.
// Hovering the badge shows the explainer immediately (desktop pointers);
// tapping/clicking pins it open. Editorial, left-aligned copy — this
// product writes left-aligned, centered text is the exception.
// `label`/`meaning` come from the DB-managed category row.
export function CategoryBadge({
  slug,
  label,
  meaning,
}: {
  slug: string;
  label: string;
  meaning: string;
}) {
  const [isPinned, setIsPinned] = useState(false);
  const [isHovering, setIsHovering] = useState(false);

  const card = (
    <div className="w-full rounded-card border border-border bg-surface p-5 text-left shadow-[0_12px_24px_rgb(0_0_0/0.45)]">
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-white">
          <CategoryBadgeIcon slug={slug} className="size-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-bold leading-5 text-text">{label}</p>
          <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-text-muted">
            Bookween verification
          </p>
        </div>
      </div>
      <p className="mt-3.5 border-t border-border pt-3.5 text-[13px] leading-[1.6] text-text-muted">
        {meaning}
      </p>
    </div>
  );

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={isPinned || isHovering}
        onClick={() => setIsPinned(true)}
        className="tap-target flex size-[18px] shrink-0 items-center justify-center rounded-full bg-accent text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
      >
        <CategoryBadgeIcon slug={slug} className="size-[11px]" strokeWidth={2.5} aria-hidden="true" />
      </button>

      {/* Hover: an anchored popover, no backdrop, gone when the pointer
          leaves — touch devices never fire this and use the pinned
          overlay below instead. */}
      {isHovering && !isPinned && (
        <span className="pointer-events-none absolute left-1/2 top-[calc(100%+10px)] z-[60] w-[300px] -translate-x-1/2">
          {card}
        </span>
      )}

      {/* Tap/click: the same card, pinned as a dialog until dismissed. */}
      {isPinned && (
        <span className="fixed inset-0 z-[230] flex items-center justify-center px-6">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setIsPinned(false)}
            className="absolute inset-0 cursor-default bg-black/50"
          />
          <span role="dialog" aria-modal="true" aria-label={label} className="relative block w-full max-w-[340px]">
            {card}
            <button
              type="button"
              onClick={() => setIsPinned(false)}
              className="absolute right-4 top-4 rounded-control px-2 py-1 text-xs font-semibold text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
            >
              Close
            </button>
          </span>
        </span>
      )}
    </span>
  );
}
