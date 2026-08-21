"use client";

import { useEffect } from "react";

const VISITOR_ID_KEY = "bw_vid";

// A cookie-based visitor id has a real race: two concurrent requests (e.g.
// React's dev-mode double effect invoke, or two browser tabs opened at once)
// can each see "no cookie yet" and mint a different random id, so the
// database's uniqueness check on (postId, visitorId) never actually
// collides — confirmed this happening in practice (both requests came back
// `counted: true` for one real page load). localStorage read/write is
// synchronous, so the second of two back-to-back effect invocations in the
// same tab reads back the id the first one already wrote, instead of racing
// a round trip to the server to find out.
function getOrCreateVisitorId(): string {
  const existing = window.localStorage.getItem(VISITOR_ID_KEY);
  if (existing) return existing;

  const created = crypto.randomUUID();
  window.localStorage.setItem(VISITOR_ID_KEY, created);
  return created;
}

// Mounted once per article page load — fires exactly once per real page
// view (not duplicated by the server component's own separate
// generateMetadata/page-render data fetches, since this only runs after the
// client has actually mounted the page). No session check here: the route
// itself decides whether to count (visitor-id de-dupe, excludes the
// author's own views) — this component's only job is to ping it once.
export function ViewTracker({ postId }: { postId: string }) {
  useEffect(() => {
    const visitorId = getOrCreateVisitorId();
    void fetch(`/api/articles/${postId}/view`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId }),
    });
  }, [postId]);

  return null;
}
