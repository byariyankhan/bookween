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

import {
  exportPublicKey,
  generateMessageKeyPair,
  type MessageKeyPair,
  type PublicKeyJwk,
} from "@/lib/message-crypto";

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
): Promise<{ pair: MessageKeyPair; created: boolean } | null> {
  if (typeof indexedDB === "undefined" || !globalThis.crypto?.subtle) return null;
  try {
    const stored = await withStore<MessageKeyPair | undefined>("readonly", (store) =>
      store.get(recordKey(userId)),
    );
    if (stored?.privateKey && stored?.publicKey) return { pair: stored, created: false };

    const pair = await generateMessageKeyPair();
    await withStore("readwrite", (store) => store.put(pair, recordKey(userId)));
    return { pair, created: true };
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
export async function ensureKeyPublished(pair: MessageKeyPair): Promise<PublicKeyJwk | null> {
  try {
    const jwk = await exportPublicKey(pair.publicKey);
    const response = await fetch("/api/messages/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publicKeyJwk: jwk }),
    });
    return response.ok ? jwk : null;
  } catch {
    return null;
  }
}
