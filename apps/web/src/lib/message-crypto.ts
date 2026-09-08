// End-to-end encryption for direct messages.
//
// What this buys and what it does not, stated plainly because a security
// feature that is misunderstood is worse than none:
//
//   IT PROTECTS against a stolen database, a leaked nightly backup, and
//   anyone with server or VPS access reading private messages. Those are
//   the realistic threats here, and today all three succeed — bodies sit in
//   plaintext in Postgres and in the R2 backup.
//
//   IT DOES NOT protect against a compromised server. Bookween is a web
//   app: it serves its own JavaScript, so a server that chose to could ship
//   code that leaks the key before it is used. WhatsApp Web has the same
//   limit. Only a native app the user installs once escapes it. Say this
//   rather than promising more.
//
//   THERE IS NO FORWARD SECRECY. One key pair per person, one derived key
//   per conversation, no ratchet. Someone who takes a device key can read
//   that conversation's history. A Double Ratchet would fix it and is a far
//   larger machine; this is deliberately the simple, auditable version.
//
// ECDH P-256 rather than X25519, which is the better curve: X25519 only
// reached Chrome in 2025 and is still absent from older Android WebViews,
// which is most of this audience. P-256 has been in every browser's
// crypto.subtle for a decade. AES-GCM for the message itself.
//
// Nothing here touches the network or storage — those live in
// message-keys.ts (the browser's own key) and server/message-keys.ts (the
// public half). This file is only the maths, so it can be tested.

const KEY_ALGORITHM = { name: "ECDH", namedCurve: "P-256" } as const;
const CIPHER = "AES-GCM";
const IV_BYTES = 12;

/** The public half, as it travels to the server and back. */
export type PublicKeyJwk = { kty: string; crv: string; x: string; y: string };

export type MessageKeyPair = { publicKey: CryptoKey; privateKey: CryptoKey };

/**
 * A new identity key pair for this browser.
 *
 * `extractable: false` on the private key is the point: even a script that
 * runs on the page cannot read the raw bytes out and send them anywhere. It
 * can still ask the browser to decrypt while the page is open — no web page
 * can prevent that — but the key itself never leaves.
 *
 * The consequence is the one the founder accepted: a private key that
 * cannot be exported cannot be backed up either, so clearing site data or
 * changing device means past messages stay unreadable, permanently.
 */
export async function generateMessageKeyPair(): Promise<MessageKeyPair> {
  // deriveBits, not deriveKey: the ECDH output is fed through HKDF before
  // it is ever used as a key, and HKDF needs the raw shared secret.
  const pair = await crypto.subtle.generateKey(KEY_ALGORITHM, false, ["deriveBits"]);
  return { publicKey: pair.publicKey, privateKey: pair.privateKey };
}

export async function exportPublicKey(publicKey: CryptoKey): Promise<PublicKeyJwk> {
  const jwk = await crypto.subtle.exportKey("jwk", publicKey);
  // Only the four fields that define the point. Browsers also emit
  // `key_ops` and `ext`, which describe how THIS browser was willing to use
  // the key and mean nothing to anyone else — storing them would be storing
  // noise and inviting a mismatch on import.
  return { kty: jwk.kty!, crv: jwk.crv!, x: jwk.x!, y: jwk.y! };
}

export async function importPublicKey(jwk: PublicKeyJwk): Promise<CryptoKey> {
  return crypto.subtle.importKey("jwk", { ...jwk, ext: true }, KEY_ALGORITHM, true, []);
}

/**
 * The AES key for talking to one person: ECDH against their public key,
 * then HKDF so the shared secret is never used as a key directly.
 *
 * The salt is fixed and the info string names what the key is for. Both
 * sides derive the same key from the same two identities, so there is
 * nothing to exchange and nothing for the server to hold.
 */
export async function deriveConversationKey(
  myPrivateKey: CryptoKey,
  theirPublicKey: CryptoKey,
): Promise<CryptoKey> {
  const shared = await crypto.subtle.deriveBits(
    { name: "ECDH", public: theirPublicKey },
    myPrivateKey,
    256,
  );
  const material = await crypto.subtle.importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(32),
      info: new TextEncoder().encode("bookween:dm:v1"),
    },
    material,
    { name: CIPHER, length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * Encrypt some bytes. The IV is random per call and travels with the
 * ciphertext — reusing an IV under AES-GCM is the one mistake that breaks the
 * whole scheme, so it is generated here and never passed in.
 */
export async function encryptBytes(key: CryptoKey, plain: Uint8Array<ArrayBuffer>): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt({ name: CIPHER, iv }, key, plain);
  const packed = new Uint8Array(IV_BYTES + ciphertext.byteLength);
  packed.set(iv, 0);
  packed.set(new Uint8Array(ciphertext), IV_BYTES);
  return toBase64(packed);
}

/** The inverse of encryptBytes. Null on any failure, for the reasons decryptMessage gives. */
export async function decryptBytes(key: CryptoKey, packed: string): Promise<Uint8Array<ArrayBuffer> | null> {
  let bytes: Uint8Array;
  try {
    bytes = fromBase64(packed);
  } catch {
    return null;
  }
  if (bytes.length <= IV_BYTES) return null;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: CIPHER, iv: bytes.slice(0, IV_BYTES) },
      key,
      bytes.slice(IV_BYTES),
    );
    return new Uint8Array(plain);
  } catch {
    return null;
  }
}

/** Encrypt one message. Unchanged in behaviour; the packing now lives in encryptBytes. */
export async function encryptMessage(key: CryptoKey, text: string): Promise<string> {
  return encryptBytes(key, new TextEncoder().encode(text));
}

/**
 * Decrypt one message, or return null.
 *
 * Null rather than throwing, because every reason this fails is a normal
 * state the UI has to draw: a message from before encryption existed, one
 * encrypted to a key this browser no longer has, or a corrupted row. None
 * of them should take the thread down.
 */
export async function decryptMessage(key: CryptoKey, packed: string): Promise<string | null> {
  // AES-GCM authenticates: a wrong key or a tampered byte fails inside
  // decryptBytes rather than returning wrong plaintext. That is the property
  // worth having, so the failure is expected and not logged as an error.
  const plain = await decryptBytes(key, packed);
  return plain === null ? null : new TextDecoder().decode(plain);
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

// ── One person, several devices ────────────────────────────────────────────
//
// The scheme above derives one key from two identities, and that is what makes
// it small: both sides compute the same key and there is nothing to exchange.
// It is also what makes it single-device. ECDH(A, B) is a key only A and B can
// compute — A's other phone cannot, so a message A sends from a laptop is
// unreadable on A's own phone, and a message sent to A reaches whichever device
// last published a key and no other.
//
// The fix is not to encrypt the message once per device. A long article shared
// into a chat would then be stored three or four times over, and the store grows
// with the number of devices rather than the number of messages. Instead:
//
//   1. A random CONTENT KEY is made for each message and encrypts the body once.
//   2. That content key — 32 bytes, whatever the message length — is wrapped
//      separately for every device that may read it, using the pair key the
//      scheme above already derives.
//
// So the body is stored once and each extra device costs one small envelope.
// This is the standard shape; it is what lets a group of devices share one
// ciphertext without any of them sharing a private key.
//
// Who gets an envelope: every device of the recipient, AND every OTHER device
// of the sender. The sending device needs none of its own — it can open any
// envelope it made, because ECDH is symmetric and it holds one half of every
// pair it wrapped for.

/** 32 bytes of AES-GCM key material for one message. */
const CONTENT_KEY_BITS = 256;

export type DeviceKey = { deviceId: string; publicKeyJwk: PublicKeyJwk };

export type SealedMessage = {
  /** The body, encrypted once under the content key. */
  ciphertext: string;
  /** The content key, wrapped once per device that may read it. */
  envelopes: Array<{ deviceId: string; wrappedKey: string }>;
};

/**
 * A fresh content key.
 *
 * Extractable on purpose, unlike every other key here: its raw bytes have to be
 * exported so they can be wrapped for each device. It exists only in memory for
 * the length of one send, and it never leaves this process unwrapped.
 */
async function generateContentKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: CIPHER, length: CONTENT_KEY_BITS }, true, [
    "encrypt",
    "decrypt",
  ]);
}

/**
 * Encrypt one message for a set of devices.
 *
 * Returns null when there is nobody to encrypt to — no devices means no reader,
 * and a caller must treat that as "cannot send encrypted" rather than sending
 * an unreadable row. Callers already refuse to fall back to plaintext when
 * encryption was expected; this keeps that decision theirs.
 */
export async function sealMessage(
  myPrivateKey: CryptoKey,
  targets: DeviceKey[],
  text: string,
): Promise<SealedMessage | null> {
  if (targets.length === 0) return null;

  const contentKey = await generateContentKey();
  const ciphertext = await encryptMessage(contentKey, text);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", contentKey));

  const envelopes: Array<{ deviceId: string; wrappedKey: string }> = [];
  for (const target of targets) {
    const pairKey = await deriveConversationKey(myPrivateKey, await importPublicKey(target.publicKeyJwk));
    envelopes.push({ deviceId: target.deviceId, wrappedKey: await encryptBytes(pairKey, raw) });
  }

  return { ciphertext, envelopes };
}

/**
 * Open one message on this device.
 *
 * `peerPublicKeyJwk` is the other end of the pair that wrapped this envelope:
 * the SENDER's device key when reading someone else's message, and the device
 * the envelope was addressed to when a sender re-reads its own. The caller
 * knows which, because it knows whether it sent the message.
 *
 * Null for every ordinary failure — an envelope wrapped for a device this
 * browser no longer is, a message from before this scheme, a corrupted row —
 * because each of those is a state the thread has to draw rather than an error.
 */
export async function openMessage(
  myPrivateKey: CryptoKey,
  peerPublicKeyJwk: PublicKeyJwk,
  wrappedKey: string,
  ciphertext: string,
): Promise<string | null> {
  let pairKey: CryptoKey;
  try {
    pairKey = await deriveConversationKey(myPrivateKey, await importPublicKey(peerPublicKeyJwk));
  } catch {
    // A malformed public key from the server should not take the thread down.
    return null;
  }
  const raw = await decryptBytes(pairKey, wrappedKey);
  // The length check states what we accept rather than changing what happens:
  // sixteen bytes would import cleanly as AES-128 and then fail to decrypt one
  // step later, so the outcome is null either way. It is here so the intent is
  // written down, and it is not mutation-tested because there is nothing
  // observable to catch.
  if (raw === null || raw.length !== CONTENT_KEY_BITS / 8) return null;

  let contentKey: CryptoKey;
  try {
    contentKey = await crypto.subtle.importKey("raw", raw, { name: CIPHER }, false, ["decrypt"]);
  } catch {
    return null;
  }
  return decryptMessage(contentKey, ciphertext);
}
