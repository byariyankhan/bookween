"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DeleteArticleSheet } from "@/components/feed/delete-article-sheet";
import { DotsHorizontalIcon } from "@/components/ui/icons";

export type DraftListItem = {
  id: string;
  title: string;
  editedLabel: string;
};

// The writer's own drafts, listed to frame 654:2: one card per draft —
// title, "Edited X · Draft", and a ••• menu — then New Article.
//
// Edit opens the real editor with the draft loaded (/write/{id} already
// renders any post the caller owns); Delete goes through the same author
// DELETE /api/articles/[id] the published-article menu uses — one
// cascade, one behavior — behind the designed confirmation sheet with
// draft-appropriate copy.
export function DraftsList({ initialDrafts }: { initialDrafts: DraftListItem[] }) {
  const router = useRouter();
  const [drafts, setDrafts] = useState(initialDrafts);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete() {
    if (!pendingDeleteId) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/articles/${pendingDeleteId}`, { method: "DELETE" });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Couldn't delete the draft — try again.");
      }
      setDrafts((current) => current.filter((draft) => draft.id !== pendingDeleteId));
      setPendingDeleteId(null);
      router.refresh();
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Couldn't delete the draft — try again.",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      {/* The frame prints the count above the list; it also says the
          drafts are autosaved across devices, which is true — a draft is
          a row, not a local file, so any device signed into the account
          picks it up where it was left. */}
      <p className="text-xs text-text-secondary md:text-[13px]">
        {drafts.length} {drafts.length === 1 ? "draft" : "drafts"}
        <span className="px-1">·</span>autosaved across devices
      </p>

      {drafts.length === 0 ? (
        <div className="mt-5 rounded-card border border-border bg-card p-8 text-center">
          <p className="text-[15px] font-semibold text-text">No drafts yet</p>
          <p className="mt-2 text-[13px] leading-5 text-text-muted">
            Anything you start writing is saved here automatically until you publish it.
          </p>
        </div>
      ) : (
        // 948:2 draws the drafts two across, 470x108 with a 20px gutter.
        <ul className="mt-5 flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-5">
          {drafts.map((draft) => (
            <li
              key={draft.id}
              className="relative rounded-card border border-border bg-card px-3.5 py-3 md:min-h-[108px] md:px-[18px] md:py-[18px]"
            >
              <Link href={`/write/${draft.id}`} className="block pr-10">
                {draft.title ? (
                  <p className="line-clamp-2 min-h-10 text-sm font-bold leading-5 text-text md:text-base md:leading-6">
                    {draft.title}
                  </p>
                ) : (
                  <p className="min-h-10 text-sm font-bold italic leading-5 text-text-muted md:text-base md:leading-6">
                    Untitled draft
                  </p>
                )}
                <p className="mt-2 text-[11px] text-text-secondary md:text-xs">
                  Edited {draft.editedLabel}
                  <span className="px-1">·</span>Draft
                </p>
              </Link>

              <button
                type="button"
                aria-label={`Options for ${draft.title || "this draft"}`}
                aria-expanded={openMenuId === draft.id}
                onClick={() => setOpenMenuId((current) => (current === draft.id ? null : draft.id))}
                className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full text-text-secondary transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
              >
                <DotsHorizontalIcon className="size-5" aria-hidden="true" />
              </button>

              {openMenuId === draft.id && (
                <>
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => setOpenMenuId(null)}
                    className="fixed inset-0 z-10 cursor-default"
                  />
                  <div className="absolute right-2 top-10 z-20 w-40 overflow-hidden rounded-card border border-border bg-surface py-1 shadow-[0_12px_32px_rgb(0_0_0/0.4)]">
                    <Link
                      href={`/write/${draft.id}`}
                      className="block px-3 py-2 text-[13px] text-text transition-colors hover:bg-surface-hover"
                    >
                      Continue writing
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setDeleteError(null);
                        setPendingDeleteId(draft.id);
                      }}
                      className="block w-full px-3 py-2 text-left text-[13px] text-error transition-colors hover:bg-surface-hover"
                    >
                      Delete draft
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <Link
        href="/write"
        className="mt-6 flex h-12 w-full items-center justify-center rounded-card bg-accent text-sm font-bold text-accent-contrast transition-opacity hover:opacity-90 md:mt-8 md:h-[46px] md:w-[260px]"
      >
        New Article
      </Link>

      {pendingDeleteId && (
        <DeleteArticleSheet
          isDeleting={isDeleting}
          error={deleteError}
          onCancel={() => {
            if (!isDeleting) setPendingDeleteId(null);
          }}
          onDelete={handleDelete}
          heading="Delete Draft?"
          description="This action cannot be undone. Your draft will be permanently removed."
        />
      )}
    </>
  );
}
