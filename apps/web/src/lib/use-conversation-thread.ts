"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/messages";

// One thread, as the popup window and the full page both read it:
//   open   → the newest page (GET /api/messages/{id});
//   poll   → only what arrived since the last real message
//            (?after={id}, every POLL_INTERVAL_MS while `live`);
//   earlier→ the page before the oldest loaded one (?before={id}).
// Before this hook each surface fetched the WHOLE thread on open and the
// popup refetched the whole thread every four seconds — a long conversation
// left open paid for all of its history on every tick.
export const THREAD_POLL_INTERVAL_MS = 4000;

type ThreadState = { items: ChatMessage[]; hasEarlier: boolean; loaded: boolean };
const EMPTY: ThreadState = { items: [], hasEarlier: false, loaded: false };

type Page = { messages: ChatMessage[]; hasEarlier: boolean };

function isRealId(id: string): boolean {
  return !id.startsWith("pending-");
}

function mergeAppend(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  if (incoming.length === 0) return current;
  const seen = new Set(current.map((message) => message.id));
  const fresh = incoming.filter((message) => !seen.has(message.id));
  return fresh.length === 0 ? current : [...current, ...fresh];
}

export function useConversationThread(conversationId: string | null, live: boolean) {
  // Keyed by conversation so switching threads shows an empty thread by
  // DERIVING it, never by clearing state in an effect (the flash of the
  // previous person's messages that keying fixed once already).
  const [threads, setThreads] = useState<Record<string, ThreadState>>({});
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const thread = conversationId ? (threads[conversationId] ?? EMPTY) : EMPTY;

  const update = useCallback(
    (id: string, updater: (current: ThreadState) => ThreadState) => {
      setThreads((current) => ({ ...current, [id]: updater(current[id] ?? EMPTY) }));
    },
    [],
  );

  // Latest-message id for the poll cursor, read through a ref so the
  // interval never closes over a stale list. Written from an effect, not
  // during render — a ref is not a render value.
  const lastRealIdRef = useRef<string | null>(null);
  useEffect(() => {
    const lastReal = [...thread.items].reverse().find((message) => isRealId(message.id));
    lastRealIdRef.current = lastReal?.id ?? null;
  }, [thread.items]);

  useEffect(() => {
    if (!conversationId || !live) return;
    const id = conversationId;
    let cancelled = false;

    function fetchPage(query: string) {
      return fetch(`/api/messages/${id}${query}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((data: Page | null) => (cancelled ? null : data));
    }

    // Open: the newest page, unless this thread was already loaded once
    // (re-opening a minimized window) — then just catch up.
    const alreadyLoaded = (threads[id] ?? EMPTY).loaded;
    if (!alreadyLoaded) {
      void fetchPage("").then((data) => {
        if (!data) return;
        update(id, (current) => ({
          items: mergeAppend(data.messages, current.items.filter((m) => !isRealId(m.id))),
          hasEarlier: data.hasEarlier,
          loaded: true,
        }));
      });
    }

    function poll() {
      const after = lastRealIdRef.current;
      void fetchPage(after ? `?after=${encodeURIComponent(after)}` : "").then((data) => {
        if (!data || data.messages.length === 0) return;
        update(id, (current) => ({
          ...current,
          items: mergeAppend(current.items, data.messages),
          hasEarlier: after ? current.hasEarlier : data.hasEarlier,
          loaded: true,
        }));
      });
    }
    const interval = window.setInterval(poll, THREAD_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
    // `threads` is read once at open for the already-loaded check; the
    // effect must not re-run on every message.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, live, update]);

  const loadEarlier = useCallback(async () => {
    if (!conversationId || loadingEarlier) return;
    const id = conversationId;
    const oldest = (threads[id] ?? EMPTY).items.find((message) => isRealId(message.id));
    if (!oldest) return;
    setLoadingEarlier(true);
    try {
      const response = await fetch(`/api/messages/${id}?before=${encodeURIComponent(oldest.id)}`);
      if (!response.ok) return;
      const data = (await response.json()) as Page;
      update(id, (current) => {
        const seen = new Set(current.items.map((message) => message.id));
        return {
          ...current,
          items: [...data.messages.filter((m) => !seen.has(m.id)), ...current.items],
          hasEarlier: data.hasEarlier,
        };
      });
    } finally {
      setLoadingEarlier(false);
    }
  }, [conversationId, loadingEarlier, threads, update]);

  // The composer's optimistic bubble, then the server's real row in its place.
  const append = useCallback(
    (message: ChatMessage) => {
      if (!conversationId) return;
      update(conversationId, (current) => ({ ...current, items: [...current.items, message] }));
    },
    [conversationId, update],
  );
  const replace = useCallback(
    (optimisticId: string, message: ChatMessage) => {
      if (!conversationId) return;
      update(conversationId, (current) => ({
        ...current,
        items: current.items.some((m) => m.id === message.id)
          ? current.items.filter((m) => m.id !== optimisticId)
          : current.items.map((m) => (m.id === optimisticId ? message : m)),
      }));
    },
    [conversationId, update],
  );

  return {
    messages: thread.items,
    hasEarlier: thread.hasEarlier,
    loadingEarlier,
    loadEarlier,
    append,
    replace,
  };
}
