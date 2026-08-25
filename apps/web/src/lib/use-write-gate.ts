"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// The one client-side Write gate, shared by every Write entry point
// (desktop navbar button + mobile bottom-nav tab): verified writers go
// straight to /write, everyone else gets the apply-for-verification
// sheet. Checked on tap, not on mount — these controls render on every
// page. This is presentation only: /write, /write/[id], the draft API,
// and the publish API all re-check `profile.verifiedCategory` server-side
// regardless of what the UI shows.
export function useWriteGate() {
  const router = useRouter();
  const [isVerifyOpen, setIsVerifyOpen] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  async function openWrite() {
    if (isChecking) return;
    setIsChecking(true);
    try {
      const response = await fetch("/api/monetization/status");
      if (response.ok) {
        const status = (await response.json()) as { isWriter?: boolean };
        if (status.isWriter) {
          router.push("/write");
          return;
        }
      }
    } catch {
      // Network hiccup — fall through to the gate sheet rather than a
      // dead button.
    } finally {
      setIsChecking(false);
    }
    setIsVerifyOpen(true);
  }

  return {
    openWrite,
    isVerifyOpen,
    closeVerify: () => setIsVerifyOpen(false),
  };
}
