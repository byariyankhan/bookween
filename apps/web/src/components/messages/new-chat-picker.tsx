"use client";

import { useEffect, useState } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { SearchIcon } from "@/components/ui/icons";
import { avatarHexForId } from "@/lib/feed-format";

export type ComposeWriter = {
  id: string;
  name: string;
  initials: string;
  color: string;
  image: string | null;
  profileCode: string;
};

// The "New chat" flow. It searches real people through the same
// /api/search the search page uses, and creating the conversation goes
// through the real POST /api/conversations.
//
// The mobile version of this used to be a sheet whose entire body read
// "Search results will appear here." — a picker that could never pick
// anyone, so New Chat on a phone did nothing at all.
export function NewChatPicker({
  currentUserId,
  onClose,
  onPicked,
}: {
  currentUserId: string;
  onClose: () => void;
  onPicked: (writer: ComposeWriter, conversationId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ComposeWriter[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // The flag flips inside the debounce, not in the effect body: setting
    // it synchronously here cascades a render on every keystroke, and the
    // 250ms before the request goes out is not a load anyway.
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(query.trim())}`)
        .then((response) => (response.ok ? response.json() : null))
        .then(
          (
            data: {
              writers: {
                id: string;
                name: string;
                initials: string;
                username: string;
                image?: string | null;
              }[];
            } | null,
          ) => {
            if (cancelled || !data) return;
            setResults(
              data.writers
                .filter((writer) => writer.id !== currentUserId)
                .map((writer) => ({
                  id: writer.id,
                  name: writer.name,
                  initials: writer.initials,
                  // The search API's `color` is the 1-12 Tailwind-class
                  // enum, not the literal hex an inline style needs.
                  color: avatarHexForId(writer.id),
                  image: writer.image ?? null,
                  profileCode: writer.username,
                })),
            );
          },
        )
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [currentUserId, query]);

  async function start(writer: ComposeWriter) {
    if (busyId) return;
    setBusyId(writer.id);
    const response = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: writer.id }),
    });
    if (!response.ok) {
      setBusyId(null);
      return;
    }
    const data = (await response.json()) as { conversationId: string };
    onPicked(writer, data.conversationId);
  }

  return (
    <div className="fixed inset-0 z-[220] md:flex md:items-center md:justify-center">
      <button
        type="button"
        aria-label="Close new chat"
        onClick={onClose}
        className="absolute inset-0 bg-black/55"
      />
      <MobileBottomSheet
        ariaLabelledBy="new-chat-title"
        onClose={onClose}
        className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-canvas px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 md:static md:w-[420px] md:max-w-[calc(100vw-4rem)] md:rounded-[24px] md:border md:border-border md:p-6"
      >
        <h2 id="new-chat-title" className="pt-4 text-[18px] font-bold text-text md:pt-0">
          New chat
        </h2>
        <label className="mt-3 flex h-10 items-center gap-2 rounded-control bg-message-input px-3 text-text-muted">
          <SearchIcon className="size-4" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search people"
            aria-label="Search people"
            className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
          />
        </label>

        <ul className="mt-3 max-h-72 overflow-y-auto">
          {results.map((writer) => (
            <li key={writer.id}>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void start(writer)}
                className="flex w-full items-center gap-3 rounded-control px-1 py-2 text-left transition-colors hover:bg-white/[0.04] disabled:opacity-60"
              >
                <span
                  className="inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold text-text"
                  style={{ backgroundColor: writer.color }}
                >
                  {writer.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- external avatar URL
                    <img src={writer.image} alt="" className="size-full object-cover" />
                  ) : (
                    writer.initials
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-text">
                  {writer.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {results.length === 0 && (
          <p className="py-4 text-center text-[13px] text-text-muted">
            {isLoading ? "Searching..." : "Nobody found."}
          </p>
        )}
      </MobileBottomSheet>
    </div>
  );
}
