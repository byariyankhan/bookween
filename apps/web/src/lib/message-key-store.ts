"use client";

// This browser's own message key: made once, kept in IndexedDB, never sent
// anywhere.
//
// IndexedDB rather than localStorage because it is the only browser store
// that can hold a live CryptoKey object. That matters: a non-extractable
// key put here keeps its non-extractability, so the raw bytes never exist
// in JavaScript at all — not when it is saved, not when it is loaded, not
// when it is used. localStorage would force exporting it to a string first,
// which is exactly the thing worth avoiding.
//
// The consequence, which the UI must say out loud: clearing site data or
// using a different browser means a new key, and every message encrypted to
// the old one stays unreadable forever. There is no recovery path by
// design — a server that could restore your key could read your messages.
//
// Since 0075 the record also carries a DEVICE ID, minted here and stored
// beside the key so the two cannot come apart.
//
// That id must be unique across EVERYONE, and for a while it was not. 0075
// backfilled the id `legacy` onto every key row that already existed, and a
// browser holding such a key adopted it — so every browser in the world that
// predated the migration answered to the same name. messageEnvelope is keyed
// by (messageId, deviceId) with no user in it, so two people's browsers
// collided on one row: the server kept the first envelope and dropped the
// second, and the browser that lost was handed a key sealed to somebody
// else's. It read "This message can't be opened on this device" on messages
// its owner's own phone had just sent.
//
// So a browser still answering to `legacy` mints an id of its own here,
// KEEPING its key pair, and publishes it with `replaces` so the server renames
// the row it already owns rather than leaving an orphan beside it. The old id
// is remembered: envelopes already addressed to `legacy` were sealed to this
// same key, so they are still asked for and still open.

import { useEffect, useState } from "react";
import { LEGACY_DEVICE_ID } from "@/lib/message-devices";
import {
  exportPublicKey,
  generateMessageKeyPair,
  type MessageKeyPair,
  type PublicKeyJwk,
} from "@/lib/message-crypto";

/** Opaque, random, and never derived from anything about the browser. */
function mintDeviceId(): string {
  return crypto.randomUUID();
}

/**
 * The stored record: the key pair, the device it belongs to, and the id it
 * used to answer to (only ever `legacy`, only until every browser has moved).
 */
type StoredRecord = MessageKeyPair & { deviceId?: string; previousDeviceId?: string };

const DB_NAME = "bookween-keys";
const STORE = "message-keys";
const DB_VERSION = 1;

// Keyed by user id, so two accounts used in one browser never inherit each
// other's key — which would silently make one person's history readable to
// the other on a shared computer.
function recordKey(userId: string) {
  return `dm:${userId}`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const request = run(transaction.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => db.close();
      }),
  );
}

/**
 * This browser, as everything downstream needs to know it.
 *
 * `previousDeviceId` is non-null only for a browser that has just been moved
 * off the shared `legacy` id. It is not decoration: envelopes stored under the
 * old name were sealed to this same key, so the thread asks for both and this
 * is what tells it the second name to ask for.
 */
export type DeviceIdentity = {
  pair: MessageKeyPair;
  deviceId: string;
  previousDeviceId: string | null;
  created: boolean;
};

/**
 * The key pair for this user in this browser, making one the first time.
 *
 * Returns null when the browser cannot do it at all — a private window with
 * IndexedDB blocked, or an ancient WebView without the crypto. Null means
 * "no encryption here", which the caller must show honestly rather than
 * pretending the message is protected.
 */
export async function loadOrCreateKeyPair(userId: string): Promise<DeviceIdentity | null> {
  if (typeof indexedDB === "undefined" || !globalThis.crypto?.subtle) return null;
  try {
    const stored = await withStore<StoredRecord | undefined>("readonly", (store) =>
      store.get(recordKey(userId)),
    );
    if (stored?.privateKey && stored?.publicKey) {
      if (stored.deviceId && stored.deviceId !== LEGACY_DEVICE_ID) {
        return {
          pair: stored,
          deviceId: stored.deviceId,
          previousDeviceId: stored.previousDeviceId ?? null,
          created: false,
        };
      }
      // Either a record from before device ids existed, or one already
      // answering to the shared `legacy`. Both need a name of their own — see
      // the note at the top of this file for what sharing one cost. The KEY is
      // untouched, so every envelope ever sealed to this browser still opens;
      // only the name on the door changes.
      const deviceId = mintDeviceId();
      const migrated: StoredRecord = { ...stored, deviceId, previousDeviceId: LEGACY_DEVICE_ID };
      await withStore("readwrite", (store) => store.put(migrated, recordKey(userId)));
      return { pair: migrated, deviceId, previousDeviceId: LEGACY_DEVICE_ID, created: false };
    }

    const pair = await generateMessageKeyPair();
    const deviceId = mintDeviceId();
    await withStore("readwrite", (store) => store.put({ ...pair, deviceId }, recordKey(userId)));
    return { pair, deviceId, previousDeviceId: null, created: true };
  } catch {
    return null;
  }
}

/**
 * Make sure the server holds the public half of this browser's key.
 *
 * Called on every load rather than only on creation: a key can exist here
 * while the publish that should have followed it failed, and a recipient
 * whose key never reached the server simply cannot be written to.
 */
export async function ensureKeyPublished(
  pair: MessageKeyPair,
  deviceId: string,
  // The id this browser used to answer to, when it has just been moved off the
  // shared `legacy`. The server RENAMES that row instead of writing a second
  // one: two rows for one browser would mean two envelopes per message, one of
  // them under a name another person's browser also answers to — which is the
  // collision this migration exists to end.
  replaces?: string | null,
): Promise<PublicKeyJwk | null> {
  try {
    const jwk = await exportPublicKey(pair.publicKey);
    const response = await fetch("/api/messages/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        publicKeyJwk: jwk,
        deviceId,
        label: describeDevice(),
        ...(replaces ? { replaces } : {}),
      }),
    });
    return response.ok ? jwk : null;
  } catch {
    return null;
  }
}

/**
 * A name the reader will recognise on their device screen.
 *
 * Deliberately coarse, and never a fingerprint: a browser family and a platform
 * family, both taken from strings the browser already sends on every request.
 * "Chrome on Android" is enough to tell two devices apart on a list of three;
 * anything more precise would be building an identifier we have no use for.
 */
function describeDevice(): string | null {
  if (typeof navigator === "undefined") return null;
  const agent = navigator.userAgent;
  const browser =
    /Edg\//.test(agent) ? "Edge"
    : /OPR\//.test(agent) ? "Opera"
    : /Firefox\//.test(agent) ? "Firefox"
    : /Chrome\//.test(agent) ? "Chrome"
    : /Safari\//.test(agent) ? "Safari"
    : null;
  const platform =
    /Android/.test(agent) ? "Android"
    : /iPhone|iPad|iPod/.test(agent) ? "iOS"
    : /Mac OS X/.test(agent) ? "Mac"
    : /Windows/.test(agent) ? "Windows"
    : /Linux/.test(agent) ? "Linux"
    : null;
  if (browser && platform) return `${browser} on ${platform}`;
  return browser ?? platform;
}

/**
 * This device's id, for callers that need to name it without doing any crypto.
 *
 * The conversation list is the case: the server joins in the envelope addressed
 * to this device, so the id has to travel with the request that fetches the
 * list — before any conversation is open and before any key is derived.
 *
 * Null while it is being read, and null forever in a browser that cannot store
 * a key at all. Both mean the same thing to a caller: ask without a device id
 * and get rows it cannot open, which is honest and is what it would have got
 * anyway.
 */
export function useDeviceId(userId: string | null): {
  deviceId: string | null;
  previousDeviceId: string | null;
} {
  // Carries its user so signing out DERIVES null rather than setting it. A
  // setState in the effect body costs a cascading render to reach the same
  // answer, and would briefly hand the previous account's device id to the new
  // one — which on a shared computer is not merely untidy.
  const [resolved, setResolved] = useState<{
    userId: string;
    deviceId: string | null;
    previousDeviceId: string | null;
  } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void loadOrCreateKeyPair(userId).then((own) => {
      if (cancelled) return;
      setResolved({
        userId,
        deviceId: own?.deviceId ?? null,
        previousDeviceId: own?.previousDeviceId ?? null,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return userId && resolved?.userId === userId
    ? { deviceId: resolved.deviceId, previousDeviceId: resolved.previousDeviceId }
    : NO_DEVICE_YET;
}

// One frozen object rather than a fresh literal per render: this is a hook
// return value, and callers put it in dependency arrays.
const NO_DEVICE_YET = { deviceId: null, previousDeviceId: null } as const;
