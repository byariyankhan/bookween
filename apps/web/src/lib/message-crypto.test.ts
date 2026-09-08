import { describe, expect, it } from "vitest";
import {
  decryptMessage,
  deriveConversationKey,
  encryptMessage,
  exportPublicKey,
  generateMessageKeyPair,
  importPublicKey,
} from "./message-crypto";

// Two people, as the real thing has them: each holds only their own private
// key and the other's public key, exactly as it travels through the server.
async function pair() {
  const [alice, bob] = await Promise.all([generateMessageKeyPair(), generateMessageKeyPair()]);
  const [alicePub, bobPub] = await Promise.all([
    exportPublicKey(alice.publicKey).then(importPublicKey),
    exportPublicKey(bob.publicKey).then(importPublicKey),
  ]);
  return {
    aliceKey: await deriveConversationKey(alice.privateKey, bobPub),
    bobKey: await deriveConversationKey(bob.privateKey, alicePub),
    alice,
    bob,
  };
}

describe("message-crypto", () => {
  it("lets the two people, and only them, read the message", async () => {
    const { aliceKey, bobKey } = await pair();
    const packed = await encryptMessage(aliceKey, "the meeting is at seven");
    expect(await decryptMessage(bobKey, packed)).toBe("the meeting is at seven");
  });

  it("both sides derive the same key without exchanging one", async () => {
    // This is the whole reason the server never holds a key: the shared
    // secret is a consequence of the two identities, not a thing sent.
    const { aliceKey, bobKey } = await pair();
    const fromAlice = await encryptMessage(aliceKey, "ping");
    const fromBob = await encryptMessage(bobKey, "pong");
    expect(await decryptMessage(bobKey, fromAlice)).toBe("ping");
    expect(await decryptMessage(aliceKey, fromBob)).toBe("pong");
  });

  it("never uses the raw ECDH secret as the key — HKDF really runs", async () => {
    // Both sides agree either way, so a round-trip test cannot see this.
    // But an ECDH output is a curve x-coordinate, not uniform random bytes,
    // and feeding it straight into AES is the classic shortcut. Deriving
    // the shared bits by hand and showing they do NOT decrypt is the only
    // assertion that catches the shortcut being taken.
    const [alice, bob] = await Promise.all([generateMessageKeyPair(), generateMessageKeyPair()]);
    const bobPub = await importPublicKey(await exportPublicKey(bob.publicKey));
    const key = await deriveConversationKey(alice.privateKey, bobPub);
    const packed = await encryptMessage(key, "secret");

    const rawShared = await crypto.subtle.deriveBits(
      { name: "ECDH", public: bobPub },
      alice.privateKey,
      256,
    );
    const rawKey = await crypto.subtle.importKey(
      "raw",
      rawShared,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"],
    );
    expect(await decryptMessage(rawKey, packed)).toBeNull();
  });

  it("is unreadable to a third person holding the ciphertext", async () => {
    // The server's position: it has the row and neither private key.
    const { aliceKey } = await pair();
    const eavesdropper = await pair();
    const packed = await encryptMessage(aliceKey, "private");
    expect(await decryptMessage(eavesdropper.aliceKey, packed)).toBeNull();
  });

  it("refuses a tampered ciphertext instead of returning wrong text", async () => {
    // AES-GCM authenticates. Someone with database write access can destroy
    // a message but cannot quietly change what it says.
    const { aliceKey, bobKey } = await pair();
    const packed = await encryptMessage(aliceKey, "transfer 100");
    const bytes = atob(packed).split("");
    bytes[bytes.length - 3] = String.fromCharCode(bytes[bytes.length - 3].charCodeAt(0) ^ 0x01);
    expect(await decryptMessage(bobKey, btoa(bytes.join("")))).toBeNull();
  });

  it("never reuses an IV, so the same text encrypts differently every time", async () => {
    // Repeating an IV under AES-GCM breaks confidentiality outright, and
    // identical ciphertexts would leak that two messages say the same thing.
    const { aliceKey, bobKey } = await pair();
    const packets = await Promise.all(
      Array.from({ length: 50 }, () => encryptMessage(aliceKey, "same words")),
    );
    expect(new Set(packets).size).toBe(50);
    expect(new Set(packets.map((p) => p.slice(0, 16))).size).toBe(50);
    for (const packet of packets) {
      expect(await decryptMessage(bobKey, packet)).toBe("same words");
    }
  });

  it("carries Bengali, emoji and newlines back exactly", async () => {
    // The audience writes Bengali. A byte-level round trip is not optional.
    const { aliceKey, bobKey } = await pair();
    const text = "আসসালামু আলাইকুম\nকেমন আছেন? 🙂 — ৭টা বাজে";
    expect(await decryptMessage(bobKey, await encryptMessage(aliceKey, text))).toBe(text);
  });

  it("survives a long message", async () => {
    const { aliceKey, bobKey } = await pair();
    const text = "ক".repeat(20_000);
    expect(await decryptMessage(bobKey, await encryptMessage(aliceKey, text))).toBe(text);
  });

  it("returns null rather than throwing on rubbish", async () => {
    // Old plaintext rows, a truncated value, an empty string: all of these
    // reach this function in a real thread and none may break the screen.
    const { bobKey } = await pair();
    expect(await decryptMessage(bobKey, "")).toBeNull();
    expect(await decryptMessage(bobKey, "hello, this is an old plaintext message")).toBeNull();
    expect(await decryptMessage(bobKey, "!!!not base64!!!")).toBeNull();
    expect(await decryptMessage(bobKey, btoa("short"))).toBeNull();
  });

  it("publishes only the four fields that define the point", async () => {
    // key_ops and ext describe how one browser was willing to use the key;
    // shipping them invites an import mismatch on someone else's device.
    const { alice } = await pair();
    expect(Object.keys(await exportPublicKey(alice.publicKey)).sort()).toEqual([
      "crv",
      "kty",
      "x",
      "y",
    ]);
  });

  it("keeps the private key unexportable", async () => {
    // The reason a stolen session or an injected script cannot walk away
    // with someone's message history.
    const { alice } = await pair();
    expect(alice.privateKey.extractable).toBe(false);
    await expect(crypto.subtle.exportKey("jwk", alice.privateKey)).rejects.toThrow();
  });
});
