"use client";

import { useCallback, useEffect, useState } from "react";
import {
  decryptMessage,
  deriveConversationKey,
  encryptMessage,
  importPublicKey,
  type PublicKeyJwk,
} from "@/lib/message-crypto";
import { ensureKeyPublished, loadOrCreateKeyPair } from "@/lib/message-key-store";

/**
 * Where this conversation stands, so the UI can tell the truth about it
 * rather than showing a padlock that means nothing:
 *
 *   loading   — still finding the keys.
 *   ready     — both people have keys; messages are encrypted end to end.
 *   waiting   — the other person has not opened Bookween since encryption
 *               was turned on, so there is nothing to encrypt to yet.
 *   off       — this browser cannot do it at all (IndexedDB blocked, or a
 *               WebView with no crypto.subtle). Never pretend otherwise.
 */
export type EncryptionStatus = "loading" | "ready" | "waiting" | "off";

// How often to re-ask for the other person's key.
//
// While they have none, often: they may be opening Bookween right now, and
// until their key exists every message goes out in the clear.
//
// Once there is one, rarely — but not never. A key CHANGES when someone
// moves to a new device or clears their site data, and a sender holding the
// old one would go on encrypting to a key the recipient no longer has, so
// every message would arrive unreadable and neither side could tell why.
// Re-deriving when the published point changes is what makes that heal by
// itself instead of needing a reload nobody knows to do.
const KEY_RECHECK_WAITING_MS = 10_000;
const KEY_RECHECK_READY_MS = 60_000;

/**
 * The keys for one conversation, and the two operations that use them.
 *
 * Deriving happens once per conversation and is held for as long as the
 * thread is open. The key itself is a non-extractable CryptoKey — it cannot
 * be read out of here by anything, including this module.
 */
export function useMessageEncryption(userId: string | null, conversationId: string | null) {
  // Carries its conversation so switching threads DERIVES "loading" rather
  // than setting it — a status set synchronously in the effect body costs a
  // second render to reach the same screen, and would briefly show the
  // previous conversation's state on the new one.
  const [resolved, setResolved] = useState<{
    conversationId: string;
    status: EncryptionStatus;
  } | null>(null);
  // The derived key lives in state, not a ref, on purpose: `encrypt` and
  // `decrypt` close over it, so when the other person re-keys these
  // functions change identity. That is what tells the thread to throw away
  // what it failed to read with the old key and try the whole conversation
  // again, instead of leaving those messages marked unreadable forever.
  const [key, setKey] = useState<CryptoKey | null>(null);
  const status: EncryptionStatus =
    conversationId && resolved?.conversationId === conversationId ? resolved.status : "loading";

  useEffect(() => {
    if (!userId || !conversationId) return;
    let cancelled = false;
    let retry: number | undefined;
    const setStatus = (next: EncryptionStatus) =>
      setResolved({ conversationId, status: next });

    void (async () => {
      const own = await loadOrCreateKeyPair(userId);
      if (cancelled) return;
      if (!own) {
        setStatus("off");
        return;
      }
      // Published on every load, not only on creation: a key can exist in
      // this browser while the publish that should have followed it failed,
      // and a key the server never received cannot be written to.
      await ensureKeyPublished(own.pair);
      if (cancelled) return;

      // The other person's key may not exist YET — they may be opening
      // Bookween in the next minute. Checking once and giving up is how
      // this feature quietly stops working: the banner would say "not
      // encrypted" and every message would go out in the clear for as long
      // as the thread stayed open, even after their key arrived. So keep
      // asking, at a rate that costs nothing, until there is one.
      // The point we last derived from, so a re-check only does work when
      // the other person's key has actually changed.
      let derivedFrom: string | null = null;

      const attempt = async (): Promise<void> => {
        const response = await fetch(`/api/messages/${conversationId}/key`).catch(() => null);
        if (cancelled) return;
        if (!response?.ok) {
          setStatus("off");
          return;
        }
        const data = (await response.json()) as { publicKeyJwk: PublicKeyJwk | null };
        if (cancelled) return;

        if (!data.publicKeyJwk) {
          setStatus("waiting");
          retry = window.setTimeout(() => void attempt(), KEY_RECHECK_WAITING_MS);
          return;
        }

        const fingerprint = `${data.publicKeyJwk.x}.${data.publicKeyJwk.y}`;
        if (fingerprint !== derivedFrom) {
          try {
            const theirs = await importPublicKey(data.publicKeyJwk);
            const derived = await deriveConversationKey(own.pair.privateKey, theirs);
            if (cancelled) return;
            setKey(derived);
            derivedFrom = fingerprint;
            setStatus("ready");
          } catch {
            if (!cancelled) setStatus("off");
            return;
          }
        }
        retry = window.setTimeout(() => void attempt(), KEY_RECHECK_READY_MS);
      };
      await attempt();
    })();

    return () => {
      cancelled = true;
      if (retry !== undefined) window.clearTimeout(retry);
    };
  }, [userId, conversationId]);

  const encrypt = useCallback(
    async (text: string): Promise<string | null> => {
      if (!key) return null;
      try {
        return await encryptMessage(key, text);
      } catch {
        // Better to send nothing than to send in the clear a message the
        // sender believes is encrypted.
        return null;
      }
    },
    [key],
  );

  const decrypt = useCallback(
    async (packed: string): Promise<string | null> => {
      if (!key) return null;
      return decryptMessage(key, packed);
    },
    [key],
  );

  return { status, encrypt, decrypt, canEncrypt: status === "ready" };
}
