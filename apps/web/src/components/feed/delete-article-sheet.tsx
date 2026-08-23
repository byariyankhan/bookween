"use client";

import { useEffect } from "react";
import { TrashIcon } from "@/components/ui/icons";

export function DeleteArticleSheet({
  isDeleting,
  error,
  onCancel,
  onDelete,
}: {
  isDeleting: boolean;
  error: string | null;
  onCancel: () => void;
  onDelete: () => Promise<void>;
}) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isDeleting) onCancel();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isDeleting, onCancel]);

  return (
    <div className="fixed inset-0 z-[220] md:hidden">
      <button
        type="button"
        aria-label="Cancel article deletion"
        disabled={isDeleting}
        onClick={onCancel}
        className="absolute inset-0 bg-black/55"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-article-title"
        className="animate-[fade-in-up_200ms_ease-out_both] absolute inset-x-0 bottom-0 min-h-[363px] rounded-t-[28px] bg-surface px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_32px_rgb(0_0_0/0.35)]"
      >
        <div className="mx-auto h-1 w-10 rounded-pill bg-[#4D5966]/50" aria-hidden="true" />

        <div className="pt-9 text-center">
          <TrashIcon className="mx-auto size-6 text-error" aria-hidden="true" />
          <h2 id="delete-article-title" className="mt-8 text-[21px] font-bold leading-7 text-text">
            Delete Article?
          </h2>
          <p className="mt-3 text-sm leading-5 text-text-muted">
            This action cannot be undone. Your article, along with its comments and engagement data,
            will be permanently removed.
          </p>
          {error && (
            <p role="alert" className="mt-3 text-xs text-error">
              {error}
            </p>
          )}
        </div>

        <div className="mt-6">
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void onDelete()}
            className="flex h-12 w-full items-center justify-center rounded-pill bg-error text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? "Deleting..." : "Delete Permanently"}
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="mt-2 flex h-10 w-full items-center justify-center text-sm font-semibold text-text transition-colors hover:text-text-muted disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </section>
    </div>
  );
}
