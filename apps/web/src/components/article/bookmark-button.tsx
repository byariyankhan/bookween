"use client";

import { useState } from "react";
import { BookmarkFilledIcon, BookmarkIcon } from "@/components/ui/icons";
import { authClient } from "@/lib/auth-client";

export function BookmarkButton({
  postId,
  initiallyBookmarked,
}: {
  postId: string;
  initiallyBookmarked: boolean;
}) {
  const { data: session } = authClient.useSession();
  const [isBookmarked, setIsBookmarked] = useState(initiallyBookmarked);
  const [isSaving, setIsSaving] = useState(false);

  if (!session) return null;

  async function toggle() {
    if (isSaving) return;
    setIsSaving(true);
    const next = !isBookmarked;

    const response = next
      ? await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postId }),
        })
      : await fetch(`/api/bookmarks/${postId}`, { method: "DELETE" });

    setIsSaving(false);
    if (response.ok) {
      setIsBookmarked(next);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={isSaving}
      aria-pressed={isBookmarked}
      aria-label={isBookmarked ? "Remove bookmark" : "Save to bookmarks"}
      className={`inline-flex size-10 items-center justify-center rounded-control border border-border transition-colors hover:bg-surface-hover disabled:opacity-60 ${
        isBookmarked ? "text-accent" : "text-text-muted"
      }`}
    >
      {isBookmarked ? (
        <BookmarkFilledIcon className="h-[18px] w-3.5" aria-hidden="true" />
      ) : (
        <BookmarkIcon className="size-[18px]" aria-hidden="true" />
      )}
    </button>
  );
}
