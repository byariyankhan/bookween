"use client";

import { useState } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { UserAvatar } from "@/components/ui/user-avatar";

// The unfriend confirmation from the "mobile-unfriend popup" Figma frame
// (425:110) — drag handle, 72px avatar, uppercase name, explanation, and
// Cancel / accent Unfriend actions. `onConfirm` performs the real DELETE; the
// sheet only closes itself on success (no fake optimistic dismissal).
export function UnfriendSheet({
  name,
  image,
  onCancel,
  onConfirm,
}: {
  name: string;
  image: string | null;
  onCancel: () => void;
  onConfirm: () => Promise<boolean>;
}) {
  const [isRemoving, setIsRemoving] = useState(false);
  const firstName = name.trim().split(/\s+/)[0] || name;

  async function handleConfirm() {
    if (isRemoving) return;
    setIsRemoving(true);
    const succeeded = await onConfirm();
    setIsRemoving(false);
    if (succeeded) onCancel();
  }

  return (
    <div className="fixed inset-0 z-[230]">
      <button
        type="button"
        aria-label="Cancel"
        onClick={onCancel}
        className="absolute inset-0 bg-black/50"
      />
      <MobileBottomSheet
        ariaLabel={`Unfriend ${name}`}
        onClose={onCancel}
        className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-5 rounded-t-[24px] border-t border-border bg-canvas px-6 pb-8 pt-10 shadow-[0_-12px_32px_rgb(0_0_0/0.5)] md:inset-x-auto md:left-1/2 md:bottom-auto md:top-1/2 md:w-[340px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px] md:border"
      >
        <div className="flex flex-col items-center gap-3">
          <UserAvatar name={name} image={image} className="size-[72px] text-xl" />
          <p className="text-sm font-semibold uppercase tracking-wide text-text-muted">{name}</p>
        </div>

        <div className="flex flex-col gap-2 text-center">
          <p className="text-lg font-bold text-text">Unfriend {firstName}?</p>
          <p className="text-[13px] leading-[1.5] text-text-muted">
            They won&apos;t be notified. You&apos;ll need to send a new friend request to reconnect.
          </p>
        </div>

        <div className="flex w-full gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isRemoving}
            className="h-11 flex-1 rounded-pill border-[1.5px] border-border text-sm font-bold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          {/* Accent, not red: the redrawn frame (425:121) makes Unfriend the
              accent action. Nothing is destroyed that a new request cannot
              rebuild, which is what the copy above says. */}
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={isRemoving}
            className="h-11 flex-1 rounded-pill bg-accent text-sm font-bold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRemoving ? "Removing…" : "Unfriend"}
          </button>
        </div>
      </MobileBottomSheet>
    </div>
  );
}
