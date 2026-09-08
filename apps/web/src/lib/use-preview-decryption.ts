"use client";

import { useEffect, useMemo, useState } from "react";
import {
  decryptMessage,
  deriveConversationKey,
  importPublicKey,
  type PublicKeyJwk,
} from "@/lib/message-crypto";
import { loadOrCreateKeyPair } from "@/lib/message-key-store";

type Peer = { conversationId: string; publicKeyJwk: PublicKeyJwk };

/**
 * The last message of each conversation, decrypted for the list.
 *
 * Without this the messages list would be a column of blanks: the server
 * cannot write a preview for a message it cannot read, which is the whole
 * point of the encryption. So the list decrypts its own previews, using one
 * bulk fetch of counterpart keys rather than a request per row.
 *
 * Returns a map from conversation id to plain text. A conversation missing
 * from it is one whose preview could not be read — no key yet, or a message
 * encrypted to a key this device no longer has — and the caller shows that
 * honestly rather than showing base64.
 */
export function usePreviewDecryption(
  userId: string | null,
  conversations: ReadonlyArray<{ id: string; previewCiphertext: string | null }>,
): Record<string, string> {
  const [previews, setPreviews] = useState<Record<string, string>>({});

  // Only the encrypted ones, as a stable string so this effect runs when
  // the actual ciphertexts change and not on every re-render of the list.
  const pending = useMemo(
    () =>
      conversations
        .filter((conversation) => conversation.previewCiphertext)
        .map((conversation) => `${conversation.id}:${conversation.previewCiphertext}`)
        .join("|"),
    [conversations],
  );

  useEffect(() => {
    if (!userId || pending === "") return;
    let cancelled = false;

    void (async () => {
      const own = await loadOrCreateKeyPair(userId);
      if (cancelled || !own) return;
      const response = await fetch("/api/messages/keys/peers").catch(() => null);
      if (cancelled || !response?.ok) return;
      const { peers } = (await response.json()) as { peers: Peer[] };
      if (cancelled) return;

      const next: Record<string, string> = {};
      for (const entry of pending.split("|")) {
        const separator = entry.indexOf(":");
        const conversationId = entry.slice(0, separator);
        const ciphertext = entry.slice(separator + 1);
        const peer = peers.find((candidate) => candidate.conversationId === conversationId);
        if (!peer) continue;
        try {
          const theirs = await importPublicKey(peer.publicKeyJwk);
          const key = await deriveConversationKey(own.pair.privateKey, theirs);
          const text = await decryptMessage(key, ciphertext);
          if (text !== null) next[conversationId] = text;
        } catch {
          // One unreadable row must not cost the rest of the list.
        }
      }
      if (!cancelled) setPreviews(next);
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, pending]);

  return previews;
}
