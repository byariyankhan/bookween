"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// The one action on an Articles-screen row. Removal is the full
// content-removal cascade (comments, likes, bookmarks, reach-engine rows,
// stored images) and notifies the author — the confirm says exactly that
// before anything fires.
export function ArticleAdminActions({
  articleId,
  title,
  isDraft,
}: {
  articleId: string;
  title: string;
  isDraft: boolean;
}) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    const label = title.trim() || "(untitled draft)";
    const confirmed = window.confirm(
      `Permanently remove ${isDraft ? "the draft" : "the article"} "${label}"?\n\n` +
        "This deletes it and everything attached to it (comments, likes, bookmarks, images). " +
        "The author will be notified. This cannot be undone.",
    );
    if (!confirmed || isDeleting) return;

    setIsDeleting(true);
    setError(null);
    const response = await fetch(`/api/admin/articles/${articleId}`, { method: "DELETE" });
    setIsDeleting(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn't remove the article.");
      return;
    }
    router.refresh();
  }

  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleDelete}
        disabled={isDeleting}
        className="rounded-md border border-admin-danger/40 px-3 py-1.5 text-[12px] font-semibold text-admin-danger transition-colors hover:bg-admin-danger/10 disabled:opacity-60"
      >
        {isDeleting ? "Removing…" : "Remove"}
      </button>
      {error && <span className="text-[11px] text-admin-danger">{error}</span>}
    </span>
  );
}
