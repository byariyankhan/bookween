// The live channel for one conversation: new messages, typing, read marks.
//
// Redis pub/sub rather than an in-process emitter. Today `web` is a single
// container and an emitter would work, but it would work by accident — the
// day a second container exists, half the readers stop hearing the other
// half and nothing fails loudly. Redis is already running here for rate
// limiting, so this costs two connections and no new dependency.
//
// A SUBSCRIBED ioredis connection cannot run ordinary commands, so the
// subscriber is its own client and publishing gets a second one. Neither is
// shared with rate-limit.ts for that reason.
//
// Nothing here is durable and nothing here is authorization. A message is
// saved to Postgres first and published second; a subscriber that missed an
// event catches up on its next fetch. Who may listen is decided by the
// route, against conversationParticipant, before it ever subscribes.

import Redis from "ioredis";

export type ConversationEvent =
  | {
      type: "message";
      id: string;
      senderId: string;
      /** Ciphertext when `encrypted` — this channel never sees plain text either. */
      text: string;
      encrypted: boolean;
      /** Which device sealed it (0075); null for a message from before per-device keys. */
      senderDeviceId?: string | null;
      /**
       * The content key wrapped for each device that may read it.
       *
       * All of them, not just the subscriber's: this channel is shared by both
       * participants and does not know which device is listening. A device
       * cannot open an envelope addressed to another — that is what the scheme
       * rests on — so sending them all costs a few hundred bytes and saves a
       * round trip on the hottest path in the product.
       */
      envelopes?: Array<{ deviceId: string; wrappedKey: string }>;
      createdAt: string;
    }
  /** Ephemeral, never stored: someone is composing right now. */
  | { type: "typing"; userId: string }
  /** That participant has read the thread up to `at`. */
  | { type: "read"; userId: string; at: string };

const REDIS_URL = process.env.REDIS_URL;

const globalForEvents = globalThis as unknown as {
  __bookweenPub?: Redis | null;
  __bookweenSub?: Redis | null;
  __bookweenHandlers?: Map<string, Set<(event: ConversationEvent) => void>>;
};

const handlers = (globalForEvents.__bookweenHandlers ??= new Map());

function channel(conversationId: string) {
  return `conv:${conversationId}`;
}

function client(kind: "pub" | "sub"): Redis | null {
  const key = kind === "pub" ? "__bookweenPub" : "__bookweenSub";
  if (globalForEvents[key] !== undefined) return globalForEvents[key]!;
  if (!REDIS_URL) {
    globalForEvents[key] = null;
    return null;
  }
  const redis = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 1,
    connectTimeout: 1000,
    // No commandTimeout: a subscriber connection is meant to sit idle for
    // as long as someone has a chat open. The rate limiter's 300ms bound is
    // right for a limiter and wrong here.
  });
  // ioredis emits 'error' on every reconnect attempt; unhandled, one of
  // them takes the process down. Losing the live channel must never do
  // that — the client falls back to polling and the site stays up.
  redis.on("error", () => {});
  if (kind === "sub") {
    redis.on("message", (name, payload) => {
      const listeners = handlers.get(name);
      if (!listeners || listeners.size === 0) return;
      let event: ConversationEvent;
      try {
        event = JSON.parse(payload) as ConversationEvent;
      } catch {
        return;
      }
      for (const listener of listeners) listener(event);
    });
  }
  globalForEvents[key] = redis;
  return redis;
}

/**
 * Announce something to everyone watching this conversation.
 *
 * Never throws and never blocks the caller's real work: a message that was
 * written to Postgres is delivered whether or not this succeeds, just a few
 * seconds later over the fallback poll.
 */
export async function publishConversationEvent(
  conversationId: string,
  event: ConversationEvent,
): Promise<void> {
  const redis = client("pub");
  if (!redis) return;
  try {
    await redis.publish(channel(conversationId), JSON.stringify(event));
  } catch {
    // Deliberately silent. See above.
  }
}

/**
 * Listen to one conversation. Returns null when there is no Redis to listen
 * through, which the caller must treat as "tell the client to poll instead"
 * rather than as an error.
 *
 * The returned function unsubscribes; it must be called when the connection
 * closes or the handler set grows for the lifetime of the process.
 */
export async function subscribeToConversation(
  conversationId: string,
  onEvent: (event: ConversationEvent) => void,
): Promise<(() => void) | null> {
  const redis = client("sub");
  if (!redis) return null;

  const name = channel(conversationId);
  const existing = handlers.get(name);
  const listeners = existing ?? new Set<(event: ConversationEvent) => void>();
  if (!existing) handlers.set(name, listeners);
  listeners.add(onEvent);

  // Only the first listener subscribes; the rest ride the same channel.
  if (!existing) {
    try {
      await redis.subscribe(name);
    } catch {
      listeners.delete(onEvent);
      handlers.delete(name);
      return null;
    }
  }

  return () => {
    listeners.delete(onEvent);
    if (listeners.size === 0) {
      handlers.delete(name);
      void redis.unsubscribe(name).catch(() => {});
    }
  };
}
