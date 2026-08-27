"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";

// The shape 10.04, 10.05 and 10.06 now share, after the founder's redesign
// made them siblings: a handle, a status icon over a bold title and a
// muted line, a full-bleed strip on the card tone, an optional section
// under it, then a 48px accent pill and a 40px dismiss.
//
// One layout, both widths. The three dialogs used to carry TWO trees each
// — an edge-to-edge mobile sheet and a separately written desktop card —
// six trees for three screens, which is the split this project spent a
// whole pass removing everywhere else. The redesigned frames are one
// layout, so this is one component that centres itself at md+.
export function VerificationStatusDialog({
  icon,
  title,
  body,
  strip,
  children,
  primary,
  onDismiss,
  ariaLabel,
}: {
  icon: ReactNode;
  title: string;
  body: ReactNode;
  // The full-bleed band under the copy (the badge on 10.05, the reason on
  // 10.06, the submitted date on 10.04). Omitted when a screen has none.
  strip?: ReactNode;
  children?: ReactNode;
  primary: { label: string; onClick: () => void; disabled?: boolean };
  // Omitted where the frame draws no second action.
  onDismiss?: () => void;
  ariaLabel: string;
}) {
  const router = useRouter();

  const content = (
    <>
      <div className="flex flex-col items-center gap-4 px-6 pb-4 pt-2 text-center">
        {icon}
        <h1 className="text-[20px] font-bold leading-tight text-text">{title}</h1>
        <p className="text-sm leading-[21px] text-text-muted">{body}</p>
      </div>

      {/* Full-bleed on the card tone, exactly as the frames draw it: the
          strip is a shade lighter than the sheet behind it, which is what
          separates it without a border. */}
      {strip && <div className="w-full bg-card px-6 py-4">{strip}</div>}

      {children}

      <div className="flex flex-col gap-2 px-6 pt-4">
        <button
          type="button"
          disabled={primary.disabled}
          onClick={primary.onClick}
          className="flex h-12 w-full items-center justify-center rounded-[24px] bg-accent text-[15px] font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          {primary.label}
        </button>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="flex h-10 w-full items-center justify-center text-sm font-medium text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            Dismiss
          </button>
        )}
      </div>
    </>
  );

  return (
    <main className="min-h-screen bg-canvas text-text md:flex md:items-center md:justify-center md:py-8">
      <div className="md:hidden">
        <MobileBottomSheet
          ariaLabel={ariaLabel}
          onClose={() => router.push("/")}
          className="min-h-screen w-full bg-canvas pb-7 pt-3"
        >
          {content}
        </MobileBottomSheet>
      </div>
      <section
        aria-label={ariaLabel}
        className="hidden w-[420px] max-w-[calc(100vw-4rem)] flex-col overflow-hidden rounded-[24px] border border-border bg-canvas pb-7 pt-6 shadow-[0_12px_12px_rgb(0_0_0/0.4)] md:flex"
      >
        {content}
      </section>
    </main>
  );
}
