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
 * Encrypt one message. The IV is random per message and travels with the
 * ciphertext — reusing an IV under AES-GCM is the one mistake that breaks
 * the whole scheme, so it is generated here and never passed in.
 */
export async function encryptMessage(key: CryptoKey, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt(
    { name: CIPHER, iv },
    key,
    new TextEncoder().encode(text),
  );
  const packed = new Uint8Array(IV_BYTES + ciphertext.byteLength);
  packed.set(iv, 0);
  packed.set(new Uint8Array(ciphertext), IV_BYTES);
  return toBase64(packed);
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
    return new TextDecoder().decode(plain);
  } catch {
    // AES-GCM authenticates: a wrong key or a tampered byte throws here
    // rather than returning wrong plaintext. That is the property worth
    // having, so the failure is expected and not logged as an error.
    return null;
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
