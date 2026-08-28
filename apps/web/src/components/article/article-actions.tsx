"use client";

import { BookmarkFilledIcon, BookmarkIcon, ShareIcon } from "@/components/ui/icons";
import { useArticleBookmark } from "@/lib/use-article-bookmark";

// Save + Share for one article — 234:16 puts them in the phone's own header
// bar, 975:83 puts the same pair at the right of the desktop byline. One
// component, two placements: it was called MobileArticleToolbar until the
// desktop frame drew it too, and a component named after where it happens to
// be rendered is exactly the name that goes wrong (see the mobile-support-
// header rename in 04).
//
// Save shares one state with the engagement row's Save through
// useArticleBookmark — the frames draw the same article's saved state twice
// on one screen, and two private booleans would let them disagree after a
// single tap.
export function ArticleActions({
  gap = "tight",
  postId,
  initiallyBookmarked,
  shareUrl,
  shareTitle,
}: {
  postId: string;
  initiallyBookmarked: boolean;
  shareUrl: string;
  shareTitle: string;
  // 234:16 packs them beside the phone header's other controls; 975:83 gives
  // them 12px on the desktop byline.
  gap?: "tight" | "roomy";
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
    <div className={`flex items-center ${gap === "roomy" ? "gap-3" : "gap-1"}`}>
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
