import { describe, expect, it } from "vitest";
import { LEGACY_DEVICE_ID, legacyPeerDevice } from "./message-devices";
import type { DeviceKey } from "./message-crypto";

const device = (deviceId: string): DeviceKey => ({
  deviceId,
  publicKeyJwk: { kty: "EC", crv: "P-256", x: `x-${deviceId}`, y: `y-${deviceId}` },
});

describe("legacyPeerDevice", () => {
  it("finds the peer's pre-0075 row", () => {
    const peer = legacyPeerDevice([device("phone"), device(LEGACY_DEVICE_ID)]);
    expect(peer?.deviceId).toBe(LEGACY_DEVICE_ID);
    expect(peer?.publicKeyJwk.x).toBe(`x-${LEGACY_DEVICE_ID}`);
  });

  it("returns null when the peer has no pre-0075 row", () => {
    // They joined after the migration, so there is nothing to derive against
    // and the message stays unreadable — which the thread draws rather than
    // guessing at.
    expect(legacyPeerDevice([device("phone"), device("laptop")])).toBeNull();
    expect(legacyPeerDevice([])).toBeNull();
  });

  it("cannot be handed this reader's own devices, which is the whole point", () => {
    // The bug it replaces: the caller looked the legacy row up in one map of
    // the peer's devices, then this reader's others, then this device LAST.
    // A Map takes the last write, and EVERY browser that existed before 0075
    // adopted the id "legacy" for itself — so that lookup returned the reader,
    // derived ECDH(own, own), and silently could not read a single message
    // from before per-device keys.
    //
    // This function takes only the peer's list. There is no argument to pass
    // the reader's own devices in, so the mistake has nowhere to live.
    const peerOnly = [device("their-phone")];
    expect(legacyPeerDevice(peerOnly)).toBeNull();
  });
});
