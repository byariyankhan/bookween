"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function TicketActions({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [isActing, setIsActing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function close() {
    if (isActing) return;
    setIsActing(true);
    setError(null);
    const response = await fetch(`/api/admin/tickets/${ticketId}/close`, { method: "POST" });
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
        onClick={() => void close()}
        className="rounded-pill border border-border px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        Close
      </button>
      {error && <span className="text-xs text-error">{error}</span>}
    </div>
  );
}
