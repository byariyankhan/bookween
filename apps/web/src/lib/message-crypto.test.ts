import { describe, expect, it } from "vitest";
import {
  decryptMessage,
  deriveConversationKey,
  encryptBytes,
  encryptMessage,
  exportPublicKey,
  generateMessageKeyPair,
  importPublicKey,
  openMessage,
  sealMessage,
  type DeviceKey,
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

// One person, several devices — the property the whole scheme was reshaped for.
//
// A "device" here is exactly what it is in the product: its own key pair, whose
// private half never leaves it. The only thing a device knows about any other is
// the public point the server hands it, so every test below builds its devices
// separately and passes only public keys around.
async function device(deviceId: string) {
  const keys = await generateMessageKeyPair();
  return { deviceId, keys, published: { deviceId, publicKeyJwk: await exportPublicKey(keys.publicKey) } };
}

describe("message-crypto, across devices", () => {
  it("reaches every device of the recipient, and the sender's other devices too", async () => {
    // Alice writes from her laptop. She also has a phone. Bob has two devices.
    const [laptop, alicePhone, bobPhone, bobTablet] = await Promise.all([
      device("alice-laptop"),
      device("alice-phone"),
      device("bob-phone"),
      device("bob-tablet"),
    ]);

    // Everyone who may read it EXCEPT the sending device, which needs no
    // envelope of its own: ECDH is symmetric, so it can open any envelope it
    // wrapped.
    const targets: DeviceKey[] = [alicePhone.published, bobPhone.published, bobTablet.published];
    const sealed = await sealMessage(laptop.keys.privateKey, targets, "আজ সন্ধ্যায় দেখা হবে");
    expect(sealed).not.toBeNull();

    // The body is stored ONCE however many devices read it. That is the whole
    // reason for the content key: three devices cost three 32-byte envelopes,
    // not three copies of the message.
    expect(sealed!.envelopes).toHaveLength(3);
    expect(typeof sealed!.ciphertext).toBe("string");

    const envelopeFor = (id: string) => sealed!.envelopes.find((e) => e.deviceId === id)!;
    const senderJwk = await exportPublicKey(laptop.keys.publicKey);

    // Each recipient device opens its own envelope against the SENDER's key.
    for (const reader of [alicePhone, bobPhone, bobTablet]) {
      const text = await openMessage(
        reader.keys.privateKey,
        senderJwk,
        envelopeFor(reader.deviceId).wrappedKey,
        sealed!.ciphertext,
      );
      expect(text).toBe("আজ সন্ধ্যায় দেখা হবে");
    }

    // And the sending device reads its own message back by opening any envelope
    // it made, against the key of the device that envelope was addressed to.
    const backOnTheLaptop = await openMessage(
      laptop.keys.privateKey,
      bobPhone.published.publicKeyJwk,
      envelopeFor("bob-phone").wrappedKey,
      sealed!.ciphertext,
    );
    expect(backOnTheLaptop).toBe("আজ সন্ধ্যায় দেখা হবে");
  });

  // A device reads FORWARD from the moment it is authorized and never backward.
  // This is the security property the per-device scheme exists to hold, not a
  // shortfall in it: authorizing a device — or losing one to somebody else —
  // opens a window from that moment and never a conversation's whole past. The
  // test below is its unit-level statement; scripts/verify-e2e-encryption.mjs
  // states the same thing against the real API and database.
  it("keeps a message from any device it was not sealed for, which is what makes authorization forward-only", async () => {
    const [sender, addressed, stranger] = await Promise.all([
      device("sender"),
      device("addressed"),
      device("stranger"),
    ]);
    const sealed = await sealMessage(sender.keys.privateKey, [addressed.published], "private");
    const senderJwk = await exportPublicKey(sender.keys.publicKey);

    // The stranger has the envelope — it is in the same row everyone else can
    // read — and still cannot open it, because the key it was wrapped with is
    // one only the sender and the addressed device can compute. A device
    // authorized tomorrow is in exactly this position with respect to today's
    // messages, and stays there: nothing re-wraps history for it, deliberately.
    const stolen = await openMessage(
      stranger.keys.privateKey,
      senderJwk,
      sealed!.envelopes[0].wrappedKey,
      sealed!.ciphertext,
    );
    expect(stolen).toBeNull();
  });

  it("refuses to seal when there is nobody to seal to", async () => {
    const sender = await device("sender");
    // No devices means no reader. Returning null keeps the decision with the
    // caller, which already refuses to fall back to plaintext.
    expect(await sealMessage(sender.keys.privateKey, [], "hello")).toBeNull();
  });

  it("gives every message its own content key", async () => {
    const [sender, reader] = await Promise.all([device("sender"), device("reader")]);
    const senderJwk = await exportPublicKey(sender.keys.publicKey);
    const one = await sealMessage(sender.keys.privateKey, [reader.published], "same text");
    const two = await sealMessage(sender.keys.privateKey, [reader.published], "same text");

    // Comparing the two ciphertexts proves nothing here, and an earlier version
    // of this test did exactly that: the IV is fresh per call, so identical
    // plaintext under a SHARED content key still produces different bytes. It
    // passed against a build that cached one key for the whole process.
    //
    // The discriminator is cross-opening. One message's envelope carries one
    // message's key, so it must not open a different message's body.
    expect(
      await openMessage(reader.keys.privateKey, senderJwk, one!.envelopes[0].wrappedKey, two!.ciphertext),
    ).toBeNull();
    expect(
      await openMessage(reader.keys.privateKey, senderJwk, two!.envelopes[0].wrappedKey, one!.ciphertext),
    ).toBeNull();

    // And each still opens its own.
    expect(
      await openMessage(reader.keys.privateKey, senderJwk, one!.envelopes[0].wrappedKey, one!.ciphertext),
    ).toBe("same text");
  });

  it("returns null rather than wrong text when an envelope is tampered with", async () => {
    const [sender, reader] = await Promise.all([device("sender"), device("reader")]);
    const sealed = await sealMessage(sender.keys.privateKey, [reader.published], "the real message");
    const senderJwk = await exportPublicKey(sender.keys.publicKey);

    const wrapped = sealed!.envelopes[0].wrappedKey;
    // Flip one base64 character in the middle of the wrapped key.
    const flipped =
      wrapped.slice(0, 20) + (wrapped[20] === "A" ? "B" : "A") + wrapped.slice(21);

    expect(await openMessage(reader.keys.privateKey, senderJwk, flipped, sealed!.ciphertext)).toBeNull();
    // And a tampered BODY fails the same way — AES-GCM authenticates both.
    const body = sealed!.ciphertext;
    const bentBody = body.slice(0, 20) + (body[20] === "A" ? "B" : "A") + body.slice(21);
    expect(await openMessage(reader.keys.privateKey, senderJwk, wrapped, bentBody)).toBeNull();
  });

  it("survives a malformed public key from the server", async () => {
    const [sender, reader] = await Promise.all([device("sender"), device("reader")]);
    const sealed = await sealMessage(sender.keys.privateKey, [reader.published], "hello");
    // A row that has been corrupted, or a key from a curve we do not use. The
    // thread has to draw something; it must not throw.
    const rubbish = { kty: "EC", crv: "P-256", x: "not-a-point", y: "not-a-point" };
    expect(
      await openMessage(reader.keys.privateKey, rubbish, sealed!.envelopes[0].wrappedKey, sealed!.ciphertext),
    ).toBeNull();
  });

  it("keeps the old single-key path working unchanged", async () => {
    // Messages written before this scheme decrypt through the original
    // functions, and must keep doing so: they cannot be re-encrypted, because
    // nobody but the two devices involved could ever read them.
    const { aliceKey, bobKey } = await pair();
    const packed = await encryptMessage(aliceKey, "written before per-device keys");
    expect(await decryptMessage(bobKey, packed)).toBe("written before per-device keys");
  });
});

describe("message-crypto, envelope shape", () => {
  it("refuses a wrapped key that is not a 256-bit key", async () => {
    const [sender, reader] = await Promise.all([device("sender"), device("reader")]);
    const senderJwk = await exportPublicKey(sender.keys.publicKey);
    const readerPub = await importPublicKey(reader.published.publicKeyJwk);
    const pairKey = await deriveConversationKey(sender.keys.privateKey, readerPub);

    // A correctly wrapped envelope, but carrying sixteen bytes instead of
    // thirty-two. Without the length check this imports cleanly as AES-128 and
    // fails one step later; refusing it here says what we actually accept.
    const short = await encryptBytes(pairKey, new Uint8Array(16));
    const sealed = await sealMessage(sender.keys.privateKey, [reader.published], "hello");

    expect(await openMessage(reader.keys.privateKey, senderJwk, short, sealed!.ciphertext)).toBeNull();
  });
});
