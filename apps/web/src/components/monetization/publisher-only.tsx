"use client";

import type { ReactNode } from "react";
import { NonPublisherGate } from "./non-publisher-gate";
import { useEarnings, type EarningsPayload } from "./use-earnings";

// Every monetization screen starts the same way: fetch the earnings
// payload, hold the frame while it loads, and show a reader the gate
// instead. That preamble was copy-pasted into five components — four
// one-purpose `*-route.tsx` wrappers and the router — so the loading
// placeholder and the meaning of "may see this" existed in five places
// and could drift apart in five directions.
//
// One definition. `render` gets the loaded payload, so nothing downstream
// has to re-check that it exists.
export function PublisherOnly({
  render,
}: {
  render: (data: EarningsPayload) => ReactNode;
}) {
  const { data, isLoading } = useEarnings();

  if (isLoading || !data) {
    // Deliberately empty, not a spinner: this is one fetch that usually
    // resolves in a blink, and a spinner that flashes is worse than a
    // frame that fills.
    return <main className="mobile-page-no-nav-offset min-h-screen bg-canvas" />;
  }

  if (!data.access.isVerifiedPublisher) {
    return <NonPublisherGate />;
  }

  return <>{render(data)}</>;
}
