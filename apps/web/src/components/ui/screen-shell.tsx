"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

// The chrome the frames repeat across sections — 06.14-06.18 (663:2 and
// its siblings) and 08.11 (664:2) all draw the same one: a 28px header row
// with a back chevron and a bold title, an optional muted line under it,
// then the content in a 14px-gapped column.
//
// One shell, both widths — the mobile frames are the column, and at md it
// centres. Near-identical page chromes are exactly the split this project
// spent a whole pass merging away, so this lives in ui/ rather than inside
// whichever section happened to need it first.
export function ScreenShell({
  title,
  subtitle,
  fallbackHref,
  children,
}: {
  title: string;
  subtitle?: string;
  // Where back lands with no history to return to.
  fallbackHref: string;
  children: ReactNode;
}) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push(fallbackHref);
  }

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas">
      <div className="mx-auto flex w-full max-w-[560px] flex-col gap-3.5 px-6 pb-10 pt-7">
        <div className="flex h-7 items-center">
          <button
            type="button"
            aria-label="Go back"
            onClick={goBack}
            className="-ml-1 flex h-7 items-center pr-1 text-[30px] leading-none text-text-secondary transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            &lsaquo;
          </button>
          <h1 className="text-[18px] font-bold leading-tight text-text">{title}</h1>
        </div>
        {subtitle && <p className="text-[13px] leading-normal text-text-muted">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

// The frames' card: #0e0e12 on a #24242b border, 12px radius, 14px pad.
export const SCREEN_CARD =
  "flex flex-col gap-2 rounded-card border border-border bg-card p-3.5";

// Their 30px label/value row inside a card.
export const SCREEN_ROW = "flex h-[30px] items-center justify-between gap-3";
export const SCREEN_ROW_LABEL = "text-[13px] font-medium text-text";
export const SCREEN_ROW_VALUE = "text-xs text-text-muted";

// The full-width 48px action at the bottom of every one of these screens.
export const SCREEN_PRIMARY =
  "flex h-12 w-full items-center justify-center rounded-card bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60";
export const SCREEN_SECONDARY =
  "flex h-12 w-full items-center justify-center rounded-card border border-border bg-surface text-sm font-semibold text-text transition-colors hover:border-surface-hover disabled:cursor-not-allowed disabled:opacity-60";

// The frames' own destructive treatment (663:85): a red-tinted fill on a
// red border, red label. Worth knowing this exists — it is the reason a
// green "Delete" anywhere else in the file reads as a slip rather than a
// house style.
export const SCREEN_DANGER =
  "flex h-12 w-full items-center justify-center rounded-card border border-error bg-error/15 text-sm font-semibold text-error transition-colors hover:bg-error/25 disabled:cursor-not-allowed disabled:opacity-60";

// Field label above a card-shaped input (663:70).
export const SCREEN_LABEL = "text-[11px] font-semibold uppercase tracking-wide text-text-muted";
export const SCREEN_INPUT =
  "w-full rounded-card border border-border bg-card p-3.5 text-sm text-text placeholder:text-text-muted outline-none transition-colors focus:border-accent";
