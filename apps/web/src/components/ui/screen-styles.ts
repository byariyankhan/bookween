// The style constants ScreenShell's screens share.
//
// They live OUTSIDE screen-shell.tsx on purpose. That file is "use client",
// and every export of a client module becomes a client REFERENCE when a
// server component imports it — so `className={SCREEN_CARD}` in a server
// page rendered the literal text of a thrown-error function as the class
// list, and the card, the rows and the buttons on /series and
// /series/[id]/manage came out unstyled. Found by measuring the page, not
// by reading it: mobile /series/[id]/manage overflowed to 706px because
// SCREEN_ROW's truncation never applied. A plain module has no such
// boundary, so both server and client screens get the real strings.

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
