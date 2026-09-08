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
// beside the key so the two cannot come apart. A browser that already held a
// key when per-device keys arrived adopts the id 0075 backfilled onto its row,
// so that row is updated rather than duplicated and its old messages keep
// working. A fresh install mints a random one.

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

/** The stored record: the key pair, plus the device it belongs to. */
type StoredRecord = MessageKeyPair & { deviceId?: string };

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
 * The key pair for this user in this browser, making one the first time.
 *
 * Returns null when the browser cannot do it at all — a private window with
 * IndexedDB blocked, or an ancient WebView without the crypto. Null means
 * "no encryption here", which the caller must show honestly rather than
 * pretending the message is protected.
 */
export async function loadOrCreateKeyPair(
  userId: string,
): Promise<{ pair: MessageKeyPair; deviceId: string; created: boolean } | null> {
  if (typeof indexedDB === "undefined" || !globalThis.crypto?.subtle) return null;
  try {
    const stored = await withStore<StoredRecord | undefined>("readonly", (store) =>
      store.get(recordKey(userId)),
    );
    if (stored?.privateKey && stored?.publicKey) {
      // A record written before 0075 has a key and no device id. It adopts the
      // id the migration backfilled, so the row it already owns is updated in
      // place — mint a fresh one here instead and this browser would orphan its
      // own row and lose every message encrypted to it.
      if (stored.deviceId) {
        return { pair: stored, deviceId: stored.deviceId, created: false };
      }
      const adopted: StoredRecord = { ...stored, deviceId: LEGACY_DEVICE_ID };
      await withStore("readwrite", (store) => store.put(adopted, recordKey(userId)));
      return { pair: adopted, deviceId: LEGACY_DEVICE_ID, created: false };
    }

    const pair = await generateMessageKeyPair();
    const deviceId = mintDeviceId();
    await withStore("readwrite", (store) => store.put({ ...pair, deviceId }, recordKey(userId)));
    return { pair, deviceId, created: true };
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
): Promise<PublicKeyJwk | null> {
  try {
    const jwk = await exportPublicKey(pair.publicKey);
    const response = await fetch("/api/messages/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publicKeyJwk: jwk, deviceId, label: describeDevice() }),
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
export function useDeviceId(userId: string | null): string | null {
  // Carries its user so signing out DERIVES null rather than setting it. A
  // setState in the effect body costs a cascading render to reach the same
  // answer, and would briefly hand the previous account's device id to the new
  // one — which on a shared computer is not merely untidy.
  const [resolved, setResolved] = useState<{ userId: string; deviceId: string | null } | null>(
    null,
  );

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void loadOrCreateKeyPair(userId).then((own) => {
      if (!cancelled) setResolved({ userId, deviceId: own?.deviceId ?? null });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return userId && resolved?.userId === userId ? resolved.deviceId : null;
}
