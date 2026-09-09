import type { DeviceKey } from "@/lib/message-crypto";

/**
 * The one place the legacy device id is written down.
 *
 * It has to be known on both sides — the browser adopts it when it finds a key
 * with no device id, and the server backfilled every pre-0075 row with it — and
 * the architecture rule forbids a client module from importing `@/server/*`.
 * Two copies of a constant that must agree is precisely the drift this
 * codebase's tooling exists to prevent, so it lives here, in a module both may
 * import, and nowhere else.
 */
export const LEGACY_DEVICE_ID = "legacy";

/**
 * The device whose key opens a message from before per-device keys.
 *
 * The pre-0075 scheme had one key per PERSON: the body was encrypted straight
 * under ECDH(sender, recipient), with no content key and no envelope. Opening
 * one therefore means deriving against the OTHER participant's old key — and
 * only that. Which end of the conversation sent it does not matter, because
 * ECDH is symmetric and both ends compute the same pair key.
 *
 * This exists as its own function because getting it wrong is invisible. The
 * caller used to look the legacy row up in one map built from the peer's
 * devices, then the reader's own others, then the reader's own device LAST —
 * and a Map takes the last write. Every browser that existed before 0075
 * adopted the id `legacy` for itself, so that lookup returned ITSELF, derived
 * ECDH(own, own), and silently failed to read a single message from before the
 * migration. Passing only the peer's devices makes that mistake unspellable.
 */
export function legacyPeerDevice(peerDevices: DeviceKey[]): DeviceKey | null {
  return peerDevices.find((device) => device.deviceId === LEGACY_DEVICE_ID) ?? null;
}
