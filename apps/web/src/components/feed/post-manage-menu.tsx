"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import { DeleteArticleSheet } from "@/components/feed/delete-article-sheet";
import { DotsIcon, ImageIcon, PencilIcon } from "@/components/ui/icons";
import { Toast, useToast } from "@/components/ui/toast";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";

// The kebab menu on a profile's own article cards — Edit (to the real
// editor, which already handles re-publishing an already-published post
// correctly), a quick Change cover (skips opening the full editor just to
// swap one image), and Delete. Every trigger stops propagation: the card
// itself is a full-bleed `<Link>` overlay (see post-card.tsx), so without
// this every click here would also navigate to the article.
export function PostManageMenu({
  postId,
  articleTitle,
  onDeleted,
  onCoverImageChange,
}: {
  postId: string;
  // Only used to name the stored object when a cover is replaced — the
  // upload should be called after the article, not after the file the
  // writer happened to pick.
  articleTitle?: string;
  onDeleted: () => void;
  onCoverImageChange: (url: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast, showToast } = useToast();

  function stop(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  async function handleCoverFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      showToast(`Image is too large (max ${MAX_IMAGE_UPLOAD_LABEL})`);
      return;
    }

    setIsBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", "cover");
      formData.append("articleId", postId);
      formData.append("title", articleTitle ?? "");
      const uploadResponse = await fetch("/api/upload/image", { method: "POST", body: formData });
      const uploadBody = (await uploadResponse.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!uploadResponse.ok || !uploadBody.url) {
        showToast(uploadBody.error ?? "Couldn't upload image — try again.");
        return;
      }

      const patchResponse = await fetch(`/api/articles/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverImageUrl: uploadBody.url }),
      });
      if (patchResponse.ok) {
        onCoverImageChange(uploadBody.url);
      } else {
        showToast("Couldn't save the new cover — try again.");
      }
    } finally {
      setIsBusy(false);
    }
  }

  async function deleteArticle() {
    setDeleteError(null);
    setIsBusy(true);
    try {
      const response = await fetch(`/api/articles/${postId}`, { method: "DELETE" });
      if (response.ok) {
        onDeleted();
        setIsDeleteOpen(false);
        return;
      }

      const message = "Couldn't delete the article. Try again.";
      setDeleteError(message);
      showToast(message);
    } catch {
      const message = "Couldn't delete the article. Try again.";
      setDeleteError(message);
      showToast(message);
    } finally {
      setIsBusy(false);
    }
  }

  function requestDelete() {
    setIsOpen(false);
    // The designed confirmation dialog on every viewport (it centers as a
    // modal card on md+ — Figma desktop-delete-article-popup).
    setDeleteError(null);
    setIsDeleteOpen(true);
  }

  return (
    <div className="pointer-events-auto relative">
      <button
        type="button"
        aria-label="Manage article"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        disabled={isBusy}
        onClick={(event) => {
          stop(event);
          setIsOpen((current) => !current);
        }}
        className="flex size-7 items-center justify-center rounded-control bg-black/60 text-text transition-colors hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <DotsIcon className="size-4" aria-hidden="true" />
      </button>

      {isOpen && (
        <>
          {/* Click-outside-to-close, same pattern as the nav popovers. */}
          <button
            type="button"
            aria-label="Close menu"
            onClick={(event) => {
              stop(event);
              setIsOpen(false);
            }}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div
            role="menu"
            className="absolute right-0 top-full z-50 mt-1 w-40 overflow-hidden rounded-control border border-text-muted/15 bg-surface py-1 shadow-card"
          >
            <Link
              href={`/write/${postId}`}
              role="menuitem"
              onClick={(event) => event.stopPropagation()}
              className="flex items-center gap-2 px-3 py-2 text-sm text-text hover:bg-surface-hover"
            >
              <PencilIcon className="size-3.5" aria-hidden="true" />
              Edit
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={(event) => {
                stop(event);
                setIsOpen(false);
                fileInputRef.current?.click();
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-text hover:bg-surface-hover"
            >
              <ImageIcon className="size-3.5" aria-hidden="true" />
              Change cover
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={(event) => {
                stop(event);
                requestDelete();
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-error hover:bg-surface-hover"
            >
              Delete
            </button>
          </div>
        </>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => {
          event.stopPropagation();
          void handleCoverFileChange(event);
        }}
      />
      <Toast message={toast} />
      {isDeleteOpen && (
        <DeleteArticleSheet
          isDeleting={isBusy}
          error={deleteError}
          onCancel={() => setIsDeleteOpen(false)}
          onDelete={deleteArticle}
        />
      )}
    </div>
  );
}
