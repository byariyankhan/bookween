"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Navbar } from "@/components/navigation/navbar";

// The screen an unhandled render error reaches. Without this file Next
// serves its own default — a bare white page with a stack-shaped message on
// a site that is otherwise near-black — and, worse, it looks like the site
// is broken rather than that one page failed.
//
// Deliberately says nothing about what went wrong. `error.message` in
// production is Next's generic digest string, not the real message, but
// even that is not the reader's problem; the actual error and its stack are
// already in the server's own logs, which is where they are useful. The
// digest is printed small so a reader reporting a problem can quote it and
// it can be matched to the log line.
//
// Matches not-found.tsx: the real Navbar, the app's own tokens, and one way
// forward. Reset comes first because a transient failure — a database blip,
// a slow upstream — is the common case and retrying costs nothing.
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Reaches the browser console for a signed-in tester and, in a server
    // render, the container log that `vps-ops diagnose` reads.
    console.error("Unhandled error", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="mx-auto flex w-full max-w-[560px] flex-col items-start px-4 pb-24 pt-16 md:pt-24">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">Error</p>
        <h1 className="mt-2 text-[24px] font-bold leading-snug text-text md:text-[30px]">
          Something went wrong on our side
        </h1>
        <p className="mt-3 text-sm leading-6 text-text-secondary">
          This page failed to load. It is not something you did, and nothing you
          were reading or writing has been lost. Trying again often works.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-11 items-center justify-center rounded-control bg-accent px-5 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-control border border-border px-5 text-sm font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            Back to reading
          </Link>
        </div>
        {error.digest && (
          <p className="mt-6 text-xs text-text-muted">
            Reference: <span className="font-mono">{error.digest}</span>
          </p>
        )}
      </main>
    </div>
  );
}
