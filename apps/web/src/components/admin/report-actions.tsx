"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// The one client-interactive island on the otherwise server-rendered
// /admin/reports page — same pattern as decision-actions.tsx.
export function ReportActions({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [isActing, setIsActing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(action: "resolved" | "dismissed") {
    if (isActing) return;
    setIsActing(true);
    setError(null);
    const response = await fetch(`/api/admin/reports/${reportId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setIsActing(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Something went wrong — try again.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        disabled={isActing}
        onClick={() => void act("resolved")}
        className="rounded-pill bg-accent px-3 py-1.5 text-xs font-semibold text-accent-contrast transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        Resolve
      </button>
      <button
        type="button"
        disabled={isActing}
        onClick={() => void act("dismissed")}
        className="rounded-pill border border-border px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        Dismiss
      </button>
      {error && <span className="text-xs text-error">{error}</span>}
    </div>
  );
}
