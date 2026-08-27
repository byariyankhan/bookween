"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { TrashIcon } from "@/components/ui/icons";

export function DeleteArticleSheet({
  isDeleting,
  error,
  onCancel,
  onDelete,
  heading = "Delete Article?",
  description = "This action cannot be undone. Your article, along with all its comments and engagement data, will be permanently removed.",
}: {
  isDeleting: boolean;
  error: string | null;
  onCancel: () => void;
  onDelete: () => Promise<void>;
  // The drafts page reuses this exact designed confirmation with copy that
  // fits an unpublished draft (no comments/engagement to warn about).
  heading?: string;
  description?: string;
}) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isDeleting) onCancel();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isDeleting, onCancel]);

  // Portaled to <body>: this sheet mounts inside an ArticleCard, whose
  // hover-lift transform creates a containing block — a `fixed` overlay
  // rendered in place would position against the CARD, not the viewport
  // (real bug: the modal rendered squashed inside the card on desktop).
  return createPortal(
    <div className="fixed inset-0 z-[220] md:flex md:items-center md:justify-center">
      <button
        type="button"
        aria-label="Cancel article deletion"
        disabled={isDeleting}
        onClick={onCancel}
        className="absolute inset-0 bg-black/55"
      />
      <MobileBottomSheet
        ariaLabelledBy="delete-article-title"
        onClose={onCancel}
        className="absolute inset-x-0 bottom-0 min-h-[363px] rounded-t-[28px] bg-surface px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_rgb(0_0_0/0.35)] md:static md:min-h-0 md:w-[420px] md:max-w-[calc(100vw-4rem)] md:rounded-[24px] md:border md:border-border md:p-8"
      >

        <div className="pt-9 text-center md:pt-0">
          {/* Frame 269:2346: the trash icon sits in a red-tinted circle
              on desktop. */}
          <span className="mx-auto flex size-12 items-center justify-center rounded-full text-error md:bg-error/10">
            <TrashIcon className="size-6" aria-hidden="true" />
          </span>
          <h2 id="delete-article-title" className="mt-8 text-[20px] font-bold leading-7 text-text md:mt-5">
            {heading}
          </h2>
          <p className="mt-3 text-sm leading-5 text-text-muted">{description}</p>
          {error && (
            <p role="alert" className="mt-3 text-xs text-error">
              {error}
            </p>
          )}
        </div>

        <div className="mt-6 md:mt-5">
          <div className="hidden h-px w-full bg-border md:mb-5 md:block" />
          {/* FIGMA 06.13 (265:137) fills this button with the accent
              green. Kept red: the same file's Edit Series screen (663:85)
              draws a real destructive treatment — red text on a red
              border — so a green "Delete Permanently" reads as a slip,
              not a house style, and this is the one action here that
              takes an article and every comment on it for good. */}
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void onDelete()}
            className="flex h-12 w-full items-center justify-center rounded-pill bg-error text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 md:rounded-[24px] md:text-[15px]"
          >
            {isDeleting ? "Deleting..." : "Delete Permanently"}
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="mt-2 flex h-10 w-full items-center justify-center text-sm font-semibold text-text transition-colors hover:text-text-muted disabled:cursor-not-allowed disabled:opacity-60 md:mt-3 md:h-auto md:text-text-muted md:underline md:hover:text-text"
          >
            Cancel
          </button>
        </div>
      </MobileBottomSheet>
    </div>,
    document.body,
  );
}
