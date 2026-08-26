"use client";

import { useState } from "react";
import Link from "next/link";
import { DeleteArticleSheet } from "@/components/feed/delete-article-sheet";
import { PencilIcon, TrashIcon } from "@/components/ui/icons";

export type DraftListItem = {
  id: string;
  title: string;
  excerpt: string;
  editedLabel: string;
  coverImageUrl: string | null;
};

// The writer's own drafts, listed. Edit opens the real editor with the draft
// loaded (/write/{id} already renders any post the caller owns); Delete goes
// through the same author DELETE /api/articles/[id] the published-article
// menu uses — one cascade, one behavior — behind the designed confirmation
// sheet with draft-appropriate copy.
export function DraftsList({ initialDrafts }: { initialDrafts: DraftListItem[] }) {
  const [drafts, setDrafts] = useState(initialDrafts);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function openDelete(id: string) {
    setDeleteError(null);
    setPendingDeleteId(id);
  }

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
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Couldn't delete the draft — try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (drafts.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center">
        <p className="text-[15px] font-semibold text-text">No drafts yet</p>
        <p className="mt-2 text-[13px] leading-5 text-text-muted">
          Anything you start writing is saved here automatically until you publish it.
        </p>
        <Link
          href="/write"
          className="mt-5 inline-flex h-10 items-center justify-center rounded-pill bg-accent px-5 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90"
        >
          Start writing
        </Link>
      </div>
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {drafts.map((draft) => (
          <li
            key={draft.id}
            className="flex items-start gap-4 rounded-2xl border border-border bg-surface p-4"
          >
            {draft.coverImageUrl ? (
              <span
                aria-hidden="true"
                className="mt-0.5 hidden h-14 w-20 shrink-0 rounded-lg bg-canvas bg-cover bg-center sm:block"
                style={{ backgroundImage: `url(${draft.coverImageUrl})` }}
              />
            ) : null}
            <div className="min-w-0 flex-1">
              {draft.title ? (
                <p className="truncate text-[15px] font-semibold leading-6 text-text">{draft.title}</p>
              ) : (
                <p className="text-[15px] font-semibold italic leading-6 text-text-muted">Untitled draft</p>
              )}
              {draft.excerpt && (
                <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-text-muted">{draft.excerpt}</p>
              )}
              <p className="mt-2 text-[11px] text-text-muted">Edited {draft.editedLabel}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href={`/write/${draft.id}`}
                className="flex h-9 items-center gap-1.5 rounded-pill border border-border px-3.5 text-[13px] font-semibold text-text transition-colors hover:border-accent hover:text-accent"
              >
                <PencilIcon className="size-4" aria-hidden="true" />
                Edit
              </Link>
              <button
                type="button"
                aria-label="Delete draft"
                onClick={() => openDelete(draft.id)}
                className="flex size-9 items-center justify-center rounded-pill border border-border text-text-muted transition-colors hover:border-error hover:text-error"
              >
                <TrashIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>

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
