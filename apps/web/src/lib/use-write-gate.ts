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
      // Verification, not monetization, is what decides this. The gate used
      // to ask /api/monetization/status, which coupled the Write button to
      // the Partner Program; when that endpoint was removed with the old
      // monetization model, a 404 here would have sent verified writers to
      // the apply sheet instead of the editor. `verifiedCategory` is the
      // same column the server re-checks, and this endpoint already serves
      // it to the profile menu.
      const response = await fetch("/api/user/profile-code");
      if (response.ok) {
        const profile = (await response.json()) as { verifiedCategory?: string | null };
        if (profile.verifiedCategory) {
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
