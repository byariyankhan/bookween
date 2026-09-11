"use client";

import { useEffect, useMemo, useState } from "react";
import {
  decryptMessage,
  deriveConversationKey,
  importPublicKey,
  openMessage,
  type DeviceKey,
} from "@/lib/message-crypto";
import { LEGACY_DEVICE_ID } from "@/lib/message-devices";
import { loadOrCreateKeyPair } from "@/lib/message-key-store";

type ConversationDevices = { conversationId: string; devices: DeviceKey[] };

/** What the list needs about one row's last message to open it. */
type PreviewRow = {
  id: string;
  previewCiphertext: string | null;
  previewSenderDeviceId: string | null;
  previewWrappedKey: string | null;
};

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
  conversations: ReadonlyArray<PreviewRow>,
): Record<string, string> {
  const [previews, setPreviews] = useState<Record<string, string>>({});

  // Only the encrypted ones, as a stable string so this effect runs when
  // the actual ciphertexts change and not on every re-render of the list.
  // Only the encrypted ones, as a stable string so this effect runs when the
  // actual ciphertexts change and not on every re-render of the list. Since
  // 0075 the envelope belongs in the key too: a row whose wrapped key arrives
  // late must re-run, not sit blank.
  const pending = useMemo(
    () =>
      conversations
        .filter((conversation) => conversation.previewCiphertext)
        .map((conversation) =>
          JSON.stringify([
            conversation.id,
            conversation.previewCiphertext,
            conversation.previewSenderDeviceId,
            conversation.previewWrappedKey,
          ]),
        )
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
      const { conversations: keyed } = (await response.json()) as {
        conversations: ConversationDevices[];
      };
      if (cancelled) return;

      const next: Record<string, string> = {};
      for (const entry of pending.split("|")) {
        const [conversationId, ciphertext, senderDeviceId, wrappedKey] = JSON.parse(entry) as [
          string,
          string,
          string | null,
          string | null,
        ];
        const devices = keyed.find((candidate) => candidate.conversationId === conversationId);
        if (!devices) continue;

        try {
          if (!senderDeviceId) {
            // Written before per-device keys: the old user-level pair. That row
            // used to be findable by its name, `legacy`, and is not any more —
            // a browser moving off that shared id renames the row it owns and
            // keeps the key. So the row named `legacy` is tried first and the
            // rest after it. Only one can work and a wrong one fails closed.
            const legacyFirst = [
              ...devices.devices.filter((device) => device.deviceId === LEGACY_DEVICE_ID),
              ...devices.devices.filter((device) => device.deviceId !== LEGACY_DEVICE_ID),
            ];
            for (const candidate of legacyFirst) {
              const theirs = await importPublicKey(candidate.publicKeyJwk);
              const key = await deriveConversationKey(own.pair.privateKey, theirs);
              const text = await decryptMessage(key, ciphertext);
              if (text !== null) {
                next[conversationId] = text;
                break;
              }
            }
            continue;
          }

          if (!wrappedKey) continue; // not addressed to this device
          const sender = devices.devices.find((device) => device.deviceId === senderDeviceId);
          if (!sender) continue;
          const text = await openMessage(
            own.pair.privateKey,
            sender.publicKeyJwk,
            wrappedKey,
            ciphertext,
          );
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
