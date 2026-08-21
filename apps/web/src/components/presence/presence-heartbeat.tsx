"use client";

import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";

const HEARTBEAT_INTERVAL_MS = 45 * 1000;

// Mounted once in the root layout. No UI — just periodically tells the
// server "this session is still active" while the tab is open and visible,
// which is what src/lib/presence.ts's online/offline derivation reads from.
export function PresenceHeartbeat() {
  const { data: session } = authClient.useSession();
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;

    function ping() {
      if (document.visibilityState !== "visible") return;
      void fetch("/api/presence/heartbeat", { method: "POST" });
    }

    ping();
    const interval = window.setInterval(ping, HEARTBEAT_INTERVAL_MS);
    document.addEventListener("visibilitychange", ping);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [userId]);

  return null;
}
