"use client";

import { sendGAEvent } from "@next/third-parties/google";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// `@next/third-parties`'s <GoogleAnalytics> only ever calls `gtag('config', ...)`
// once, when the root layout first mounts — it has no listener for Next.js App
// Router client-side navigations (confirmed by reading the installed package's
// own source, node_modules/@next/third-parties/dist/google/ga.js). That initial
// `gtag('config', ...)` call does send GA4's automatic first page_view, but every
// later in-app navigation via <Link> never triggers another one, so GA never
// learns which page a session moved to after landing — this is what showed up as
// "Views by Page title" staying empty in the dashboard despite Realtime correctly
// showing active users (Realtime only needs the session-level ping, not a
// per-page event).
//
// Skips firing on its own first run so the initial page isn't double-counted
// against the automatic page_view the <GoogleAnalytics> config call already
// sends — this component only needs to cover the navigations that call can't see.
export function GaPageviewTracker() {
  const pathname = usePathname();
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    sendGAEvent("event", "page_view", { page_path: pathname });
  }, [pathname]);

  return null;
}
