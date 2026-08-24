"use client";

import { useEffect, useRef } from "react";

// Client half of the read ladder. Measures against the visible
// `[data-article-body]` element (the page renders a mobile and a desktop
// body; only one has layout at a time):
//   meaningful — ≥30s of ACTIVE dwell (the tab visible; timer pauses when
//                it isn't) AND ≥40% of the article body scrolled past.
//   completed  — the bottom of the article body entered the viewport.
// Each report fires at most once per mount; the server re-validates
// everything (elapsed time, monotonicity, one-shot) and the author's own
// reads are dropped server-side, so this component stays dumb on purpose.
export function ReadProgressTracker({ postId }: { postId: string }) {
  const sentRef = useRef<{ meaningful: boolean; completed: boolean }>({
    meaningful: false,
    completed: false,
  });

  useEffect(() => {
    const body = Array.from(
      document.querySelectorAll<HTMLElement>("[data-article-body]"),
    ).find((el) => el.offsetParent !== null);
    if (!body) return;

    let dwellMs = 0;
    let lastTick = Date.now();
    let maxScrollFraction = 0;
    let bottomSeen = false;

    function send(stage: "meaningful" | "completed") {
      if (sentRef.current[stage]) return;
      sentRef.current[stage] = true;
      void fetch(`/api/articles/${postId}/read-progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage }),
      });
    }

    function evaluate() {
      if (!sentRef.current.meaningful && dwellMs >= 30_000 && maxScrollFraction >= 0.4) {
        send("meaningful");
      }
      if (!sentRef.current.completed && bottomSeen && dwellMs >= 30_000) {
        send("completed");
      }
    }

    const interval = window.setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === "visible") {
        dwellMs += now - lastTick;
      }
      lastTick = now;
      evaluate();
    }, 1_000);

    function onScroll() {
      const rect = body!.getBoundingClientRect();
      if (rect.height <= 0) return;
      // How much of the body has passed the bottom of the viewport.
      const passed = window.innerHeight - rect.top;
      const fraction = Math.min(1, Math.max(0, passed / rect.height));
      if (fraction > maxScrollFraction) maxScrollFraction = fraction;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // A short article can fit entirely on screen — the sentinel observer
    // marks the bottom as seen the moment it's in view, dwell still gates.
    const sentinel = document.createElement("div");
    sentinel.setAttribute("aria-hidden", "true");
    body.appendChild(sentinel);
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        bottomSeen = true;
        maxScrollFraction = 1;
        evaluate();
      }
    });
    observer.observe(sentinel);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
      sentinel.remove();
    };
  }, [postId]);

  return null;
}
