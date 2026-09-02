"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// 08.04's waiting half. A completed payment and an activated membership
// are two different events — the provider's overlay reports the first,
// the webhook creates the row behind the second. This re-renders the
// server tree until that row exists.
//
// Bounded on purpose: after ~30s it stops and says the truthful thing.
// A spinner that never ends is a worse answer than "it is taking longer
// than usual", and the membership is not lost either way — the webhook
// retries on Paddle's own schedule.
const INTERVAL_MS = 3000;
const MAX_ATTEMPTS = 10;

export function MembershipActivationWatch() {
  const router = useRouter();
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (attempts > MAX_ATTEMPTS) {
        clearInterval(timer);
        setGaveUp(true);
        return;
      }
      router.refresh();
    }, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [router]);

  if (!gaveUp) return null;
  return (
    <p className="text-center text-[11px] leading-4 text-text-muted" role="status">
      This is taking longer than usual. Your payment is safe — the membership appears on this
      page as soon as it is confirmed. Refresh in a minute, or open Manage membership.
    </p>
  );
}
