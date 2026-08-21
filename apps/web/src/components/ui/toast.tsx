"use client";

import { useState } from "react";

const TOAST_DURATION_MS = 2500;

// Shared by every upload-ish action that needs to tell the user *why*
// something didn't happen — an upload silently doing nothing on failure
// (no error, no toast, nothing) is indistinguishable from a hang, which is
// exactly what made "large images don't seem to upload" hard to diagnose:
// the size-limit rejection was already correct, it just wasn't visible.
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);

  function showToast(text: string) {
    setMessage(text);
    window.setTimeout(() => setMessage(null), TOAST_DURATION_MS);
  }

  return { toast: message, showToast };
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[200] rounded-control border border-[#1E2837] bg-surface px-4 py-3 text-sm text-text shadow-card">
      {message}
    </div>
  );
}
