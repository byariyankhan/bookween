"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMountedSession } from "@/lib/use-mounted-session";

// 05.01 draws Save twice on one screen — in the article's own header bar
// and again in the engagement row. Two components each holding their own
// `isBookmarked` boolean means tapping one leaves the other showing the
// opposite state, on the same screen, about the same article. So the
// toggle lives here once and every mounted copy hears the result.
//
// A window event rather than a store: it is the pattern this app already
// uses for cross-component coordination (see lib/nav-popovers.ts), and
// the two copies are in different subtrees of a server component, so
// there is no shared client parent to lift state into.
const BOOKMARK_CHANGED_EVENT = "bookween:article-bookmark";

type BookmarkChange = { postId: string; isBookmarked: boolean };

export function useArticleBookmark(postId: string, initiallyBookmarked: boolean) {
  const router = useRouter();
  const { data: session } = useMountedSession();
  const [isBookmarked, setIsBookmarked] = useState(initiallyBookmarked);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    function onChange(event: Event) {
      const detail = (event as CustomEvent<BookmarkChange>).detail;
      if (detail?.postId === postId) setIsBookmarked(detail.isBookmarked);
    }
    window.addEventListener(BOOKMARK_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(BOOKMARK_CHANGED_EVENT, onChange);
  }, [postId]);

  const toggle = useCallback(async () => {
    if (isSaving) return;
    // Same "show the control, send to login on click" convention as
    // Follow/Message — never hide it outright from a signed-out reader.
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
    if (!response.ok) return;

    setIsBookmarked(next);
    window.dispatchEvent(
      new CustomEvent<BookmarkChange>(BOOKMARK_CHANGED_EVENT, {
        detail: { postId, isBookmarked: next },
      }),
    );
  }, [isBookmarked, isSaving, postId, router, session]);

  return { isBookmarked, isSaving, toggle };
}
