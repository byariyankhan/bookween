"use client";

import { useCallback, useEffect, useState } from "react";
import {
  decryptMessage,
  deriveConversationKey,
  exportPublicKey,
  importPublicKey,
  openMessage,
  sealMessage,
  type DeviceKey,
  type MessageKeyPair,
  type SealedMessage,
} from "@/lib/message-crypto";
import { legacyPeerDevice } from "@/lib/message-devices";
import { ensureKeyPublished, loadOrCreateKeyPair } from "@/lib/message-key-store";

/**
 * Where this conversation stands, so the UI can tell the truth about it
 * rather than showing a padlock that means nothing:
 *
 *   loading   — still finding the keys.
 *   ready     — the other person has at least one device; messages are
 *               encrypted end to end to every device that may read them.
 *   waiting   — the other person has not opened Bookween on any device since
 *               encryption was turned on, so there is nothing to encrypt to.
 *   off       — this browser cannot do it at all (IndexedDB blocked, or a
 *               WebView with no crypto.subtle). Never pretend otherwise.
 */
export type EncryptionStatus = "loading" | "ready" | "waiting" | "off";

// How often to re-ask for the other side's devices.
//
// While there are none, often: they may be opening Bookween right now, and
// until a device exists every message goes out in the clear.
//
// Once there is one, rarely — but not never. The SET changes whenever either
// person adds a device, and a sender holding the old set would keep writing
// messages the new phone cannot open, with neither side able to tell why.
// Re-reading when the set changes is what makes that heal by itself instead of
// needing a reload nobody knows to do.
const KEY_RECHECK_WAITING_MS = 10_000;
const KEY_RECHECK_READY_MS = 60_000;

type Devices = {
  /** Everyone who gets an envelope: the peer's devices, this reader's others, and this one. */
  targets: DeviceKey[];
  /** This device's own key pair and id, for opening what arrives. */
  own: { pair: MessageKeyPair; deviceId: string };
  /** Every device seen in this conversation, by id, for deriving against a sender. */
  byId: Map<string, DeviceKey>;
  /**
   * The OTHER participant's devices, kept apart from `byId` on purpose.
   *
   * A pre-0075 message is opened by deriving against the peer's old key, and
   * `byId` cannot answer that: it is built with this device LAST, so a browser
   * whose own id is `legacy` — which is every browser that existed before the
   * migration — looked itself up, derived ECDH(own, own), and could not read a
   * single message from before per-device keys. Keeping the peer's list
   * separate is what makes that mistake unspellable.
   */
  peerDevices: DeviceKey[];
};

/**
 * The device keys for one conversation, and the two operations that use them.
 *
 * Held for as long as the thread is open. The private key is a non-extractable
 * CryptoKey — it cannot be read out of here by anything, including this module.
 */
export function useMessageEncryption(userId: string | null, conversationId: string | null) {
  // Carries its conversation so switching threads DERIVES "loading" rather than
  // setting it — a status set synchronously in the effect body costs a second
  // render to reach the same screen, and would briefly show the previous
  // conversation's state on the new one.
  const [resolved, setResolved] = useState<{
    conversationId: string;
    status: EncryptionStatus;
  } | null>(null);
  // In state, not a ref, on purpose: `seal` and `open` close over it, so when
  // the device set changes these functions change identity. That is what tells
  // the thread to throw away what it failed to read and try again, instead of
  // leaving those messages marked unreadable forever.
  const [devices, setDevices] = useState<Devices | null>(null);
  const status: EncryptionStatus =
    conversationId && resolved?.conversationId === conversationId ? resolved.status : "loading";

  useEffect(() => {
    if (!userId || !conversationId) return;
    let cancelled = false;
    let retry: number | undefined;
    const setStatus = (next: EncryptionStatus) => setResolved({ conversationId, status: next });

    void (async () => {
      const own = await loadOrCreateKeyPair(userId);
      if (cancelled) return;
      if (!own) {
        setStatus("off");
        return;
      }
      // Published on every load, not only on creation: a key can exist in this
      // browser while the publish that should have followed it failed, and a
      // key the server never received cannot be written to.
      // `previousDeviceId` is set only for a browser just moved off the shared
      // `legacy`; the server renames the row it already owns rather than
      // leaving an orphan under a name somebody else's browser also answers to.
      await ensureKeyPublished(own.pair, own.deviceId, own.previousDeviceId);
      if (cancelled) return;

      const ownJwk = await exportPublicKey(own.pair.publicKey);
      if (cancelled) return;

      // The set we last built from, so a re-check only does work when the
      // devices have actually changed.
      let builtFrom: string | null = null;

      const attempt = async (): Promise<void> => {
        const response = await fetch(
          `/api/messages/${conversationId}/key?deviceId=${encodeURIComponent(own.deviceId)}`,
        ).catch(() => null);
        if (cancelled) return;
        if (!response?.ok) {
          setStatus("off");
          return;
        }
        const data = (await response.json()) as {
          peerDevices: DeviceKey[];
          ownOtherDevices: DeviceKey[];
        };
        if (cancelled) return;

        if (data.peerDevices.length === 0) {
          setStatus("waiting");
          retry = window.setTimeout(() => void attempt(), KEY_RECHECK_WAITING_MS);
          return;
        }

        // This device is in its own target list. It costs one extra envelope
        // per message and buys a read path with no special case: EVERY reader,
        // the sender included, opens the envelope addressed to itself by
        // deriving against the sending device. Without it, a sender could not
        // read its own messages back after a reload — the server only returns
        // the envelope for the device that asked.
        const self: DeviceKey = { deviceId: own.deviceId, publicKeyJwk: ownJwk };
        const targets = [...data.peerDevices, ...data.ownOtherDevices, self];

        const fingerprint = targets
          .map((d) => `${d.deviceId}:${d.publicKeyJwk.x}.${d.publicKeyJwk.y}`)
          .sort()
          .join("|");
        if (fingerprint !== builtFrom) {
          setDevices({
            targets,
            own: { pair: own.pair, deviceId: own.deviceId },
            byId: new Map(targets.map((d) => [d.deviceId, d])),
            peerDevices: data.peerDevices,
          });
          builtFrom = fingerprint;
          setStatus("ready");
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

  /**
   * Encrypt one message for every device that may read it.
   *
   * Null means "could not", and the caller must treat that as a reason not to
   * send rather than a reason to send in the clear: a message the sender
   * believes is protected must never go out unprotected.
   */
  const seal = useCallback(
    async (text: string): Promise<SealedMessage | null> => {
      if (!devices) return null;
      try {
        return await sealMessage(devices.own.pair.privateKey, devices.targets, text);
      } catch {
        return null;
      }
    },
    [devices],
  );

  /**
   * Open one message on this device.
   *
   * Three shapes arrive here and each has to be handled, because all three
   * really exist in the table:
   *
   *   - A message with no senderDeviceId: written before per-device keys.
   *     It decrypts through the old user-level pair, which is now the peer's
   *     "legacy" device row — and this browser's own key, if it published one
   *     back then, adopted the same id.
   *   - A message with an envelope for this device: the ordinary case.
   *   - A message with no envelope for this device: sent before this device was
   *     authorized, or after it was revoked. Null, and the thread says so. The
   *     first of those is deliberate — a device reads forward from the moment it
   *     is authorized and never backward, so authorizing one grants a window
   *     rather than a whole history.
   */
  const open = useCallback(
    async (message: {
      text: string;
      senderDeviceId?: string | null;
      wrappedKey?: string | null;
    }): Promise<string | null> => {
      if (!devices) return null;

      if (!message.senderDeviceId) {
        // Written before per-device keys: the body sits straight under the
        // pair key, so this is opened by deriving against the PEER's old
        // user-level public key — never whatever `byId` holds, see the comment
        // on Devices.peerDevices.
        //
        // Their row used to be findable by its name, `legacy`. It is not any
        // more: a browser moving off that shared id renames the row it owns,
        // keeping the same key under a new name. So the peer's devices are
        // TRIED, their legacy row first if it is still called that. There are
        // at most a few, only one can work, and a wrong one fails closed.
        for (const candidate of [
          legacyPeerDevice(devices.peerDevices),
          ...devices.peerDevices,
        ]) {
          if (!candidate) continue;
          try {
            const theirs = await importPublicKey(candidate.publicKeyJwk);
            const pairKey = await deriveConversationKey(devices.own.pair.privateKey, theirs);
            const opened = await decryptMessage(pairKey, message.text);
            if (opened !== null) return opened;
          } catch {
            // Not this one. A device that cannot open it is the ordinary case
            // here, not an error — only one of them ever holds the old pair.
          }
        }
        return null;
      }

      if (!message.wrappedKey) return null;
      const sender = devices.byId.get(message.senderDeviceId);
      if (!sender) return null;
      // The wrapped key may be one filed under this browser's former name —
      // the server joins those in too. It opens the same way: same key, and
      // the other end of the pair is still the sending device.

      return openMessage(
        devices.own.pair.privateKey,
        sender.publicKeyJwk,
        message.wrappedKey,
        message.text,
      );
    },
    [devices],
  );

  return {
    status,
    seal,
    open,
    deviceId: devices?.own.deviceId ?? null,
    canEncrypt: status === "ready",
  };
}
