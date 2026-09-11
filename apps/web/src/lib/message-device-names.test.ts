import { describe, expect, it } from "vitest";
import {
  exportPublicKey,
  generateMessageKeyPair,
  openMessage,
  sealMessage,
  type DeviceKey,
} from "./message-crypto";
import { LEGACY_DEVICE_ID } from "./message-devices";

// The server's envelope reader, in the one line that matters here: the table
// is keyed by (messageId, deviceId), so a repeated id cannot be stored twice
// and the second one is dropped rather than failing the whole insert.
// (src/app/api/messages/[conversationId]/route.ts)
function storedByServer(envelopes: Array<{ deviceId: string; wrappedKey: string }>) {
  const seen = new Set<string>();
  return envelopes.filter((envelope) => {
    if (seen.has(envelope.deviceId)) return false;
    seen.add(envelope.deviceId);
    return true;
  });
}

/**
 * Why a device id must be unique across PEOPLE, not just within one.
 *
 * 0075 backfilled the id `legacy` onto every key row that existed, and a
 * browser holding such a key adopted it — so two different people's browsers
 * answered to the same name. Envelopes carry no user, so they collided on one
 * row: the server kept the first and dropped the second, and the browser that
 * lost was handed a content key sealed to somebody else's device. It read
 * "This message can't be opened on this device" on a message its owner's own
 * phone had just sent.
 *
 * loadOrCreateKeyPair now mints a unique id for such a browser and publishes
 * it with `replaces`, so the row is renamed rather than shared. These tests
 * pin both halves: what sharing a name costs, and that two names do not.
 */
describe("device names have to be unique across people", () => {
  async function browsers() {
    const [phone, mine, theirs] = await Promise.all([
      generateMessageKeyPair(),
      generateMessageKeyPair(),
      generateMessageKeyPair(),
    ]);
    return { phone, mine, theirs, phonePub: await exportPublicKey(phone.publicKey) };
  }

  it("two browsers sharing one name: the second loses its envelope", async () => {
    const { phone, mine, theirs, phonePub } = await browsers();
    // peerDevices first, own devices after — the order both clients build.
    const targets: DeviceKey[] = [
      { deviceId: LEGACY_DEVICE_ID, publicKeyJwk: await exportPublicKey(theirs.publicKey) },
      { deviceId: LEGACY_DEVICE_ID, publicKeyJwk: await exportPublicKey(mine.publicKey) },
    ];

    const sealed = await sealMessage(phone.privateKey, targets, "hello");
    const stored = storedByServer(sealed!.envelopes);
    // Two went out under one name; one row survives.
    expect(sealed!.envelopes).toHaveLength(2);
    expect(stored).toHaveLength(1);

    // And it is not mine, though my own phone sent the message.
    expect(await openMessage(mine.privateKey, phonePub, stored[0].wrappedKey, sealed!.ciphertext))
      .toBeNull();
  });

  it("with a name each, both browsers open their own", async () => {
    const { phone, mine, theirs, phonePub } = await browsers();
    const targets: DeviceKey[] = [
      { deviceId: "their-browser", publicKeyJwk: await exportPublicKey(theirs.publicKey) },
      { deviceId: "my-browser", publicKeyJwk: await exportPublicKey(mine.publicKey) },
    ];

    const sealed = await sealMessage(phone.privateKey, targets, "hello");
    const stored = storedByServer(sealed!.envelopes);
    expect(stored).toHaveLength(2);

    const forMe = stored.find((e) => e.deviceId === "my-browser")!;
    const forThem = stored.find((e) => e.deviceId === "their-browser")!;
    expect(await openMessage(mine.privateKey, phonePub, forMe.wrappedKey, sealed!.ciphertext))
      .toBe("hello");
    expect(await openMessage(theirs.privateKey, phonePub, forThem.wrappedKey, sealed!.ciphertext))
      .toBe("hello");
  });

  it("an envelope filed under the old name still opens after the rename", async () => {
    // What the `formerDeviceId` fallback is for. The browser kept its key and
    // only changed the name on the door, so nothing sealed to it is lost.
    const { phone, mine, phonePub } = await browsers();
    const sealed = await sealMessage(
      phone.privateKey,
      [{ deviceId: LEGACY_DEVICE_ID, publicKeyJwk: await exportPublicKey(mine.publicKey) }],
      "written before the rename",
    );
    const [envelope] = storedByServer(sealed!.envelopes);
    expect(envelope.deviceId).toBe(LEGACY_DEVICE_ID);

    expect(await openMessage(mine.privateKey, phonePub, envelope.wrappedKey, sealed!.ciphertext))
      .toBe("written before the rename");
  });
});
