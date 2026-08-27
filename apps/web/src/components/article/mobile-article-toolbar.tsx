"use client";

import { BookmarkFilledIcon, BookmarkIcon, ShareIcon } from "@/components/ui/icons";
import { useArticleBookmark } from "@/lib/use-article-bookmark";

// The article's own header bar actions (05.01, 234:16). Save shares one
// state with the engagement row's Save through useArticleBookmark — the
// frame draws the same article's saved state twice on one screen, and two
// private booleans would let them disagree after a single tap.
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
  const { isBookmarked, isSaving, toggle } = useArticleBookmark(postId, initiallyBookmarked);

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
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label={isBookmarked ? "Remove bookmark" : "Save article"}
        aria-pressed={isBookmarked}
        disabled={isSaving}
        onClick={() => void toggle()}
        className="flex size-9 items-center justify-center rounded-pill text-text focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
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
        className="flex size-9 items-center justify-center rounded-pill text-text focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ShareIcon className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}
