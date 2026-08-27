"use client";

import type { ReactNode } from "react";

// The filter pill 05.04 and 05.05 both draw (243:18, 244:76) — same
// control, same measurements, so one component rather than two sets of
// classes that drift. It had already drifted: notifications rendered an
// accent-tinted pill with no border, bookmarks a bordered one that turned
// into a solid accent chip above md. Same row, same job, three looks.
//
// Active is the card tone behind a lit border, not an accent fill: these
// rows sit directly under a header and an accent fill there reads as a
// primary action rather than "this is the filter you are on".
export function FilterPill({
  isActive,
  onClick,
  children,
}: {
  isActive: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      className={`flex h-[29px] shrink-0 items-center justify-center rounded-pill border px-3.5 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
        isActive
          ? "border-surface-hover bg-card/40 font-semibold text-text"
          : "border-border font-medium text-text-muted hover:text-text"
      }`}
    >
      {children}
    </button>
  );
}
