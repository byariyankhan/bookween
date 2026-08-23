"use client";

import { useEffect } from "react";

// Mounted once per article page load — fires exactly once per real page
// view (not duplicated by the server component's own separate
// generateMetadata/page-render data fetches, since this only runs after the
// client has actually mounted the page). Every view counts, including
// repeat visits from the same person and the author's own views on their
// own post — deliberate, not an oversight (see the matching note in
// api/articles/[id]/view/route.ts).
export function ViewTracker({ postId }: { postId: string }) {
  useEffect(() => {
    void fetch(`/api/articles/${postId}/view`, { method: "POST" });
  }, [postId]);

  return null;
}
