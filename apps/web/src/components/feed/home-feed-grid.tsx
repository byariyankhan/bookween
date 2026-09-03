"use client";

import { useEffect, useRef, useState } from "react";
import type { PostPreview } from "@/lib/types";
import { FeedGrid } from "./feed-grid";

// The signed-in home feed's client shell (Reach Engine Phase C).
//   Impressions: an IntersectionObserver reports which cards were actually
//   ON SCREEN (≥50% visible for ≥1s — a fast scroll past counts nothing),
//   each card at most once per page load, batched every few seconds.
//   Impressions fade what the reader keeps ignoring; they carry no global
//   weight (see the API route).
//   "Not interested": the card's × control — hides the post from their
//   home for good, removed optimistically and rolled back on failure.
//   "Load more": the next page from /api/feed/page. A signed-in reader's
//   page is "the best of what you have not been shown" (the ids on screen
//   travel with the request); a guest's is the same trending list at an
//   offset. Both stop offering the button when a page comes back short.
export function HomeFeedGrid({
  posts: initialPosts,
  hasMore: initialHasMore,
  mode,
}: {
  posts: PostPreview[];
  hasMore: boolean;
  mode: "personal" | "guest";
}) {
  const [posts, setPosts] = useState(initialPosts);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  // Everything ever shown this visit, hidden cards included — a card the
  // reader dismissed must not come back as "new" on the next page.
  const shownIdsRef = useRef<string[]>(initialPosts.map((post) => post.id));
  const containerRef = useRef<HTMLDivElement>(null);
  const reportedRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const response = await fetch("/api/feed/page", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "personal"
            ? { excludeIds: shownIdsRef.current }
            : { offset: shownIdsRef.current.length },
        ),
      });
      if (!response.ok) return;
      const data = (await response.json()) as { posts: PostPreview[]; hasMore: boolean };
      const seen = new Set(shownIdsRef.current);
      const fresh = data.posts.filter((post) => !seen.has(post.id));
      shownIdsRef.current = [...shownIdsRef.current, ...fresh.map((post) => post.id)];
      setPosts((current) => [...current, ...fresh]);
      setHasMore(data.hasMore && fresh.length > 0);
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    // Impressions are a signed-in signal; a guest has nothing to fade.
    if (mode !== "personal") return;
    const container = containerRef.current;
    if (!container) return;

    const timers = new Map<Element, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const postId = (entry.target as HTMLElement).dataset.postId;
          if (!postId || reportedRef.current.has(postId)) continue;
          if (entry.isIntersecting) {
            const timer = window.setTimeout(() => {
              if (!reportedRef.current.has(postId)) {
                reportedRef.current.add(postId);
                pendingRef.current.add(postId);
              }
              timers.delete(entry.target);
            }, 1_000);
            timers.set(entry.target, timer);
          } else {
            const timer = timers.get(entry.target);
            if (timer) {
              window.clearTimeout(timer);
              timers.delete(entry.target);
            }
          }
        }
      },
      { threshold: 0.5 },
    );
    for (const card of container.querySelectorAll("[data-post-id]")) {
      observer.observe(card);
    }

    function flush() {
      if (pendingRef.current.size === 0) return;
      const postIds = [...pendingRef.current];
      pendingRef.current.clear();
      void fetch("/api/feed/impressions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postIds }),
        keepalive: true,
      });
    }
    const flushInterval = window.setInterval(flush, 4_000);
    const onHide = () => flush();
    document.addEventListener("visibilitychange", onHide);

    return () => {
      observer.disconnect();
      for (const timer of timers.values()) window.clearTimeout(timer);
      window.clearInterval(flushInterval);
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [posts, mode]);

  async function handleNotInterested(postId: string) {
    const previous = posts;
    setPosts((current) => current.filter((post) => post.id !== postId));
    const response = await fetch("/api/feed/preference", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId, state: "hidden" }),
    });
    if (!response.ok) setPosts(previous);
  }

  return (
    <div ref={containerRef}>
      <FeedGrid
        posts={posts}
        onNotInterested={mode === "personal" ? handleNotInterested : undefined}
      />
      {hasMore && (
        <div className="pt-10 text-center">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loadingMore}
            className="rounded-pill bg-surface px-5 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text disabled:opacity-60"
          >
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}
