"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookmarkFilledIcon, BookmarkIcon, ShareIcon } from "@/components/ui/icons";
import { useMountedSession } from "@/lib/use-mounted-session";

export function MobileArticleToolbar({
  postId,
  initiallyBookmarked,
  shareUrl,
  shareTitle,
}: {
  postId: string;
  initiallyBookmarked: boolean;
  shareUrl: string;
  shareTitle: string;
}) {
  const router = useRouter();
  const { data: session } = useMountedSession();
  const [isBookmarked, setIsBookmarked] = useState(initiallyBookmarked);
  const [isSaving, setIsSaving] = useState(false);

  async function toggleBookmark() {
    if (isSaving) return;
    if (!session) {
      router.push("/login");
      return;
    }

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
    if (response.ok) setIsBookmarked(next);
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, url: shareUrl });
      } catch {
        // Dismissing the native share sheet is not an error.
      }
      return;
    }

    await navigator.clipboard?.writeText(shareUrl);
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        aria-label={isBookmarked ? "Remove bookmark" : "Save article"}
        aria-pressed={isBookmarked}
        disabled={isSaving}
        onClick={() => void toggleBookmark()}
        className="flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
      >
        {isBookmarked ? (
          <BookmarkFilledIcon className="h-5 w-4 text-accent" aria-hidden="true" />
        ) : (
          <BookmarkIcon className="size-5" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        aria-label="Share article"
        onClick={() => void share()}
        className="flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ShareIcon className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}
