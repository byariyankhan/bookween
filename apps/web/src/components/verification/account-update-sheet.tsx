"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";

// Shared shell for the account-update / verification status routes.
// Below md: the original full-height mobile sheet (children). At md+:
// the Figma desktop popup frames (269:2211/2235/2303) — a centered card
// on the dark page, per-popup width via desktopClassName, content via
// the `desktop` slot. Two slots rather than responsive overrides because
// the two layouts are structurally different (edge-to-edge mobile rows
// vs. a centered padded card).
export function AccountUpdateSheet({
  children,
  desktop,
  desktopClassName = "md:w-[460px]",
}: {
  children: ReactNode;
  desktop?: ReactNode;
  desktopClassName?: string;
}) {
  const router = useRouter();

  return (
    <main className="min-h-screen bg-canvas text-text md:flex md:items-center md:justify-center md:py-8">
      <div className="md:hidden">
        <MobileBottomSheet
          ariaLabel="Account update"
          onClose={() => router.push("/")}
          className="min-h-screen w-full bg-surface pt-3"
        >
          {children}
        </MobileBottomSheet>
      </div>
      {desktop && (
        <section
          aria-label="Account update"
          className={`hidden max-w-[calc(100vw-4rem)] flex-col rounded-[24px] border border-border bg-surface p-8 shadow-[0_12px_12px_rgb(0_0_0/0.4)] md:flex ${desktopClassName}`}
        >
          {desktop}
        </section>
      )}
    </main>
  );
}
