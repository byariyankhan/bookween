"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/messages";

// One thread, as the popup window and the full page both read it:
//   open   → the newest page (GET /api/messages/{id});
//   live   → an SSE stream (…/stream): messages, typing and read marks
//            arrive as they happen;
//   poll   → the FALLBACK, only while the stream is not connected
//            (?after={id}, every POLL_INTERVAL_MS);
//   earlier→ the page before the oldest loaded one (?before={id}).
//
// Before this hook each surface fetched the WHOLE thread on open and the
// popup refetched the whole thread every four seconds — a long conversation
// left open paid for all of its history on every tick.
//
// The poll did not go away when the stream arrived, and should not: Redis
// can be down, a proxy can eat the stream, a phone can sleep. The rule is
// exactly one of the two is running at a time, decided by whether the
// stream has said it is ready.
export const THREAD_POLL_INTERVAL_MS = 4000;

// How long a "typing" signal stays true with nothing further heard. The
// sender re-sends every few seconds while composing, so this only needs to
// outlast one gap and then clear itself.
const TYPING_TIMEOUT_MS = 6000;

type ThreadState = {
  items: ChatMessage[];
  hasEarlier: boolean;
  loaded: boolean;
  /**
   * WHICH device the loaded rows carry envelopes for.
   *
   * A row is only openable by the device the server joined its envelope for,
   * so "loaded" alone is not enough to decide the thread has what it needs:
   * a page fetched before the key store had been read carries no envelopes at
   * all, and every message in it draws as "sent before this device was
   * authorized" — forever, because nothing refetched it.
   */
  envelopesFor: string | null;
  /** ISO time the other person last read this thread; drives "Seen". */
  otherLastReadAt: string | null;
};
const EMPTY: ThreadState = {
  items: [],
  hasEarlier: false,
  loaded: false,
  envelopesFor: null,
  otherLastReadAt: null,
};

type Page = { messages: ChatMessage[]; hasEarlier: boolean; otherLastReadAt: string | null };

type StreamEvent =
  | { type: "ready" }
  | { type: "unavailable" }
  | {
      type: "message";
      id: string;
      senderId: string;
      text: string;
      encrypted: boolean;
      senderDeviceId?: string | null;
      /**
       * Every device's envelope, because the channel is shared by both
       * participants and does not know which device is listening. This client
       * picks its own; the rest are unopenable by it, which is the property the
       * whole scheme rests on.
       */
      envelopes?: Array<{ deviceId: string; wrappedKey: string }>;
      createdAt: string;
    }
  | { type: "typing"; userId: string }
  | { type: "read"; userId: string; at: string };

function isRealId(id: string): boolean {
  return !id.startsWith("pending-");
}

function mergeAppend(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  if (incoming.length === 0) return current;
  const seen = new Set(current.map((message) => message.id));
  const fresh = incoming.filter((message) => !seen.has(message.id));
  return fresh.length === 0 ? current : [...current, ...fresh];
}

/**
 * Tell the other participant this person is composing.
 *
 * Fire-and-forget on purpose: a typing signal that arrives late is worse
 * than useless, and one that fails is not worth a word to the person
 * typing. Throttling is the composer's job (MessageComposer).
 */
/**
 * Mark this thread read, but only if the person could actually have read
 * it — a "Seen" that lights up while the tab sits behind three others is a
 * false statement to the sender, and the whole point of a receipt is that
 * it is true.
 *
 * The thread is also marked read on open by each surface; this covers the
 * other half, a message that ARRIVES while the thread is already open.
 */
function markReadIfVisible(conversationId: string) {
  if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
  void fetch(`/api/messages/${conversationId}/read`, { method: "POST" }).catch(() => {});
}

export function pingTyping(conversationId: string) {
  void fetch(`/api/messages/${conversationId}/typing`, { method: "POST" }).catch(() => {});
}

/**
 * Append ?deviceId to a query that may already have one parameter.
 *
 * The server uses it to join in the envelope addressed to this device, so a
 * thread arrives ready to open. Omitted when there is no device yet, which is
 * honest: a caller with no device id has no envelope to be given.
 */
function withDevice(query: string, deviceId?: string | null, formerDeviceId?: string | null): string {
  const parts: string[] = [];
  if (deviceId) parts.push(`deviceId=${encodeURIComponent(deviceId)}`);
  // The name this browser used to answer to. Envelopes filed under it were
  // sealed to the same key, so the server joins those in too rather than
  // leaving a browser unable to read what it could read yesterday.
  if (formerDeviceId) parts.push(`formerDeviceId=${encodeURIComponent(formerDeviceId)}`);
  if (parts.length === 0) return query;
  const separator = query.includes("?") ? "&" : "?";
  return `${query}${separator}${parts.join("&")}`;
}

/**
 * Does this thread still need its opening page fetched?
 *
 * Two conditions, and the second is the one that was missing. A page is only
 * openable by the device whose envelopes the server joined into it, so a
 * thread loaded before the key store had been read — which is every thread,
 * since IndexedDB answers a beat after the thread mounts — holds rows
 * addressed to nobody. Every one of them draws as "sent before this device
 * was authorized", and nothing ever refetched them: the poll asks only for
 * messages AFTER the newest one, so it can add to a broken page but never
 * repair it.
 *
 * Exported for its test. The rule is small and the failure it prevents is
 * silent, which is exactly the combination worth pinning down.
 */
export function needsOpeningPage(
  state: { loaded: boolean; envelopesFor: string | null },
  deviceId?: string | null,
): boolean {
  return !state.loaded || state.envelopesFor !== (deviceId ?? null);
}

export function useConversationThread(
  conversationId: string | null,
  live: boolean,
  // Supplied once the conversation's device keys are known
  // (use-message-encryption.ts). Absent means nothing is decrypted, which is
  // the correct state before the keys are ready and forever on a browser that
  // cannot do encryption at all.
  //
  // It takes the whole message, not just the ciphertext: since 0075 opening one
  // needs the device that sealed it and the envelope addressed to this device,
  // and both travel on the row.
  decrypt?: (message: {
    text: string;
    senderDeviceId?: string | null;
    wrappedKey?: string | null;
  }) => Promise<string | null>,
  // This device's id, so the server can join in the envelope addressed to it.
  // Null before the key store has been read; the thread still loads, it just
  // cannot open anything yet.
  deviceId?: string | null,
  // The id this browser used to answer to, for one just moved off the shared
  // `legacy`. Only ever a fallback, and only for messages written before the
  // move — the key is the same, so those envelopes still open.
  formerDeviceId?: string | null,
) {
  // Keyed by conversation so switching threads shows an empty thread by
  // DERIVING it, never by clearing state in an effect (the flash of the
  // previous person's messages that keying fixed once already).
  const [threads, setThreads] = useState<Record<string, ThreadState>>({});
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  // The other person is composing. Carries its conversation so switching
  // threads does not inherit the previous one's indicator — derived, never
  // cleared in an effect.
  const [typing, setTyping] = useState<{ conversationId: string; at: number } | null>(null);
  // id → plain text, filled in as ciphertext is decrypted. Kept beside the
  // messages rather than written into them so the ciphertext is never
  // overwritten: a re-render, a reconnect or a key that arrives late can
  // all try again from the original.
  //
  // Tagged with the `decrypt` that produced it. When the other person
  // re-keys, `decrypt` changes identity and every earlier result — the
  // failures especially — is DERIVED as absent, so the whole thread is
  // read again with the new key rather than staying stuck on
  // "can't be opened".
  const [plainState, setPlain] = useState<{
    by: unknown;
    map: Record<string, string>;
  }>({ by: null, map: {} });
  const plain = useMemo(
    () => (plainState.by === decrypt ? plainState.map : {}),
    [plainState, decrypt],
  );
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
    // Flipped by the stream itself. While true the poll below does nothing;
    // the moment the stream drops it goes false and polling resumes, so
    // there is never a window with neither running.
    let streamReady = false;

    function fetchPage(query: string) {
      return fetch(`/api/messages/${id}${withDevice(query, deviceId, formerDeviceId)}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((data: Page | null) => (cancelled ? null : data));
    }

    // Open: the newest page, unless this thread was already loaded once
    // (re-opening a minimized window) — then just catch up.
    //
    // "Already loaded" means loaded FOR THIS DEVICE. The device id is read out
    // of IndexedDB and so arrives a beat after the thread does; the first fetch
    // goes out without it and the server, asked by nobody in particular, joins
    // no envelopes. Treating that page as loaded left every message in it
    // reading "sent before this device was authorized" for as long as the tab
    // stayed open — the poll only ever asks for messages AFTER the last one,
    // so nothing came back to repair it.
    if (needsOpeningPage(threads[id] ?? EMPTY, deviceId)) {
      void fetchPage("").then((data) => {
        if (!data) return;
        // The fetched page REPLACES what was there — same rows, now with the
        // envelopes this device can open — and keeps only the optimistic
        // bubbles that have no server row yet.
        update(id, (current) => ({
          items: mergeAppend(data.messages, current.items.filter((m) => !isRealId(m.id))),
          hasEarlier: data.hasEarlier,
          loaded: true,
          envelopesFor: deviceId ?? null,
          otherLastReadAt: data.otherLastReadAt,
        }));
      });
    }

    function poll() {
      if (streamReady) return;
      const after = lastRealIdRef.current;
      void fetchPage(after ? `?after=${encodeURIComponent(after)}` : "").then((data) => {
        if (!data) return;
        if (data.messages.some((message) => message.from === "them")) markReadIfVisible(id);
        update(id, (current) => ({
          ...current,
          items: data.messages.length ? mergeAppend(current.items, data.messages) : current.items,
          hasEarlier: after ? current.hasEarlier : data.hasEarlier,
          loaded: true,
          // Even with nothing new to show, the poll still carries how far
          // the other person has read — "Seen" must work on the fallback
          // path too, not only when the stream happens to be up.
          otherLastReadAt: data.otherLastReadAt ?? current.otherLastReadAt,
        }));
      });
    }
    const interval = window.setInterval(poll, THREAD_POLL_INTERVAL_MS);

    // The live channel. EventSource reconnects by itself, so an outage is a
    // gap in the stream and a return to polling, never a dead thread.
    const source = new EventSource(`/api/messages/${id}/stream`);
    source.onmessage = (raw) => {
      if (cancelled) return;
      let event: StreamEvent;
      try {
        event = JSON.parse(raw.data) as StreamEvent;
      } catch {
        return;
      }
      if (event.type === "ready") {
        streamReady = true;
        return;
      }
      if (event.type === "unavailable") {
        // No Redis behind the server. Stop asking and let the poll carry it.
        streamReady = false;
        source.close();
        return;
      }
      if (event.type === "message") {
        // Only the other participant's events reach a listener (the route
        // filters the subscriber's own), and every conversation here is
        // 1:1 — so anything that arrives is from "them".
        update(id, (current) => ({
          ...current,
          items: mergeAppend(current.items, [
            {
              id: event.id,
              from: "them",
              text: event.text,
              encrypted: event.encrypted,
              senderDeviceId: event.senderDeviceId ?? null,
              // Ours out of the set, or null when this device was not
              // addressed: authorized after the message was sent (a device
              // reads forward from its authorization, by design) or revoked.
              // The thread draws that rather than failing.
              // This device's own first, then the name it used to answer to
              // — a sender that has not re-read the key list yet is still
              // wrapping for the old one.
              wrappedKey:
                event.envelopes?.find((envelope) => envelope.deviceId === deviceId)?.wrappedKey ??
                event.envelopes?.find((envelope) => envelope.deviceId === formerDeviceId)
                  ?.wrappedKey ??
                null,
              createdAt: event.createdAt,
            },
          ]),
          loaded: true,
        }));
        setTyping(null);
        // It landed in a thread they already have open: that is read.
        markReadIfVisible(id);
        return;
      }
      if (event.type === "typing") {
        setTyping({ conversationId: id, at: Date.now() });
        return;
      }
      if (event.type === "read") {
        update(id, (current) => ({ ...current, otherLastReadAt: event.at }));
      }
    };
    source.onerror = () => {
      // EventSource retries on its own; polling covers the gap meanwhile.
      streamReady = false;
    };

    // Coming back to a tab that was in the background is the moment the
    // messages waiting in it are actually read.
    const onVisible = () => markReadIfVisible(id);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      source.close();
    };
    // deviceId IS a dependency: the poll's cursor fetches, the stream's
    // envelope pick and the open fetch all close over it, so an effect that
    // kept running with the pre-IndexedDB null would keep handing this device
    // rows addressed to nobody. It changes once, from null to the stored id.
    //
    // `threads` is read once at open for the already-loaded check; the
    // effect must not re-run on every message.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, live, update, deviceId, formerDeviceId]);

  useEffect(() => {
    if (!decrypt) return;
    const pending = thread.items.filter(
      (message) => message.encrypted && plain[message.id] === undefined,
    );
    if (pending.length === 0) return;

    let cancelled = false;
    void Promise.all(
      pending.map(async (message) => [message.id, await decrypt(message)] as const),
    ).then((results) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const [id, text] of results) {
        // A null result is a message this browser cannot read — encrypted
        // to a key it no longer has. It is recorded as such rather than
        // retried forever, and the thread says so instead of showing
        // base64 at the reader.
        next[id] = text ?? "";
      }
      setPlain((current) => ({
        by: decrypt,
        map: current.by === decrypt ? { ...current.map, ...next } : next,
      }));
    });

    return () => {
      cancelled = true;
    };
  }, [decrypt, thread.items, plain]);

  useEffect(() => {
    if (!typing) return;
    const timer = window.setTimeout(() => setTyping(null), TYPING_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [typing]);

  const loadEarlier = useCallback(async () => {
    if (!conversationId || loadingEarlier) return;
    const id = conversationId;
    const oldest = (threads[id] ?? EMPTY).items.find((message) => isRealId(message.id));
    if (!oldest) return;
    setLoadingEarlier(true);
    try {
      const response = await fetch(
        `/api/messages/${id}${withDevice(`?before=${encodeURIComponent(oldest.id)}`, deviceId, formerDeviceId)}`,
      );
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
  }, [conversationId, loadingEarlier, threads, update, deviceId, formerDeviceId]);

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

  // What the thread actually renders: ciphertext replaced by its plain
  // text where this browser could read it, and left flagged where it could
  // not, so the UI can say "this message can't be opened on this device"
  // rather than printing base64.
  const messages = thread.items.map((message) => {
    if (!message.encrypted) return message;
    const text = plain[message.id];
    if (text === undefined) return { ...message, text: "" };
    return text === "" ? message : { ...message, text, encrypted: false };
  });

  return {
    messages,
    hasEarlier: thread.hasEarlier,
    loadingEarlier,
    loadEarlier,
    append,
    replace,
    otherTyping: typing !== null && typing.conversationId === conversationId,
    otherLastReadAt: thread.otherLastReadAt,
  };
}
