#!/usr/bin/env node
// Two implementations of one wire format, checked against each other.
//
// `apps/web/src/lib/message-crypto.ts` and
// `apps/android/core/model/.../MessageCrypto.kt` both encrypt direct messages,
// and a message written on a phone has to open in a browser. Nothing about
// that agreement is enforced by a type: it is ECDH on the same curve, HKDF
// with the same salt and info string, AES-GCM with the IV packed the same way,
// and coordinates in the same base64 alphabet. Any one of those quietly
// different produces ciphertext the other side reads as corruption.
//
// So this script is the contract:
//
//   --emit    writes a fixture SEALED BY THIS FILE'S ALGORITHM, which the
//             Android test opens. If Android's HKDF, curve or packing differs
//             by a byte, that test fails.
//   --verify  reads a fixture SEALED BY ANDROID (written by its own test into
//             core/model/build/) and opens it here. The other direction.
//
// Neither side is trusted to check itself.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { webcrypto as crypto } from "node:crypto";

const KEY_ALGORITHM = { name: "ECDH", namedCurve: "P-256" };
const CIPHER = "AES-GCM";
const IV_BYTES = 12;

const toBase64 = (bytes) => Buffer.from(bytes).toString("base64");
const fromBase64 = (value) => new Uint8Array(Buffer.from(value, "base64"));

async function exportPublicKey(publicKey) {
  const jwk = await crypto.subtle.exportKey("jwk", publicKey);
  return { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y };
}

const importPublicKey = (jwk) =>
  crypto.subtle.importKey("jwk", { ...jwk, ext: true }, KEY_ALGORITHM, true, []);

async function deriveConversationKey(myPrivateKey, theirPublicKey) {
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

async function encryptBytes(key, plain) {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt({ name: CIPHER, iv }, key, plain);
  const packed = new Uint8Array(IV_BYTES + ciphertext.byteLength);
  packed.set(iv, 0);
  packed.set(new Uint8Array(ciphertext), IV_BYTES);
  return toBase64(packed);
}

async function decryptBytes(key, packed) {
  const bytes = fromBase64(packed);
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

async function sealMessage(myPrivateKey, targets, text) {
  const contentKey = await crypto.subtle.generateKey({ name: CIPHER, length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
  const ciphertext = await encryptBytes(contentKey, new TextEncoder().encode(text));
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", contentKey));
  const envelopes = [];
  for (const target of targets) {
    const pairKey = await deriveConversationKey(myPrivateKey, await importPublicKey(target.publicKeyJwk));
    envelopes.push({ deviceId: target.deviceId, wrappedKey: await encryptBytes(pairKey, raw) });
  }
  return { ciphertext, envelopes };
}

async function openMessage(myPrivateKey, peerPublicKeyJwk, wrappedKey, ciphertext) {
  const pairKey = await deriveConversationKey(myPrivateKey, await importPublicKey(peerPublicKeyJwk));
  const raw = await decryptBytes(pairKey, wrappedKey);
  if (raw === null || raw.length !== 32) return null;
  const contentKey = await crypto.subtle.importKey("raw", raw, { name: CIPHER }, false, ["decrypt"]);
  const plain = await decryptBytes(contentKey, ciphertext);
  return plain === null ? null : new TextDecoder().decode(plain);
}

// PKCS#8 so a JVM KeyFactory can load the same private key. The web itself
// never exports a private key — its own are non-extractable, which is the
// point — so this is a property of the FIXTURE, not of the product.
async function pair() {
  const generated = await crypto.subtle.generateKey(KEY_ALGORITHM, true, ["deriveBits", "deriveKey"]);
  return {
    publicKeyJwk: await exportPublicKey(generated.publicKey),
    pkcs8: toBase64(new Uint8Array(await crypto.subtle.exportKey("pkcs8", generated.privateKey))),
    privateKey: generated.privateKey,
  };
}

const loadPrivate = (pkcs8) =>
  crypto.subtle.importKey("pkcs8", fromBase64(pkcs8), KEY_ALGORITHM, true, ["deriveBits", "deriveKey"]);

async function emit(path) {
  // Three identities: a web browser sending, an Android phone reading, and a
  // second Android device of the same reader — because "wrapped for a device
  // that is not me" is a state the app has to draw and must not confuse with
  // a broken message.
  const sender = await pair();
  const phone = await pair();
  const other = await pair();

  const text = "পদ্মা নদীর উপর সেতুটা কাল খুলছে — যাবে নাকি? 🚉";
  const sealed = await sealMessage(sender.privateKey, [
    { deviceId: "phone", publicKeyJwk: phone.publicKeyJwk },
    { deviceId: "other", publicKeyJwk: other.publicKeyJwk },
  ], text);

  // A pre-0075 message: one key per PERSON, the body encrypted straight under
  // the pair key with no content key and no envelope.
  const legacyPairKey = await deriveConversationKey(
    sender.privateKey,
    await importPublicKey(phone.publicKeyJwk),
  );
  const legacyCiphertext = await encryptBytes(legacyPairKey, new TextEncoder().encode("before per-device keys"));

  const fixture = {
    note: "Sealed by apps/web/scripts/verify-message-crypto.mjs. Opened by MessageCryptoInteropTest.",
    text,
    sender: { deviceId: "web", publicKeyJwk: sender.publicKeyJwk },
    phone: { deviceId: "phone", publicKeyJwk: phone.publicKeyJwk, pkcs8: phone.pkcs8 },
    other: { deviceId: "other", publicKeyJwk: other.publicKeyJwk, pkcs8: other.pkcs8 },
    sealed,
    legacy: { ciphertext: legacyCiphertext, text: "before per-device keys" },
  };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(fixture, null, 2));
  console.log(`wrote ${path}`);
}

async function verify(path) {
  const fixture = JSON.parse(readFileSync(path, "utf8"));
  let checks = 0;
  const check = (label, ok) => {
    checks += 1;
    if (!ok) {
      console.error(`FAIL  ${label}`);
      process.exitCode = 1;
    } else {
      console.log(`ok    ${label}`);
    }
  };

  const web = await loadPrivate(fixture.web.pkcs8);
  const envelope = fixture.sealed.envelopes.find((e) => e.deviceId === "web");
  check("android sealed an envelope addressed to the web device", Boolean(envelope));
  const opened = envelope
    ? await openMessage(web, fixture.phone.publicKeyJwk, envelope.wrappedKey, fixture.sealed.ciphertext)
    : null;
  check(`the web opens what android sealed (${JSON.stringify(opened)})`, opened === fixture.text);

  // A device the message was NOT addressed to must fail, not read something else.
  const stranger = await pair();
  const wrong = envelope
    ? await openMessage(stranger.privateKey, fixture.phone.publicKeyJwk, envelope.wrappedKey, fixture.sealed.ciphertext)
    : null;
  check("a device with no envelope reads nothing", wrong === null);

  // The JWK android published is a point this browser can import.
  const imported = await importPublicKey(fixture.phone.publicKeyJwk).then(() => true).catch(() => false);
  check("the android public key imports as a P-256 point", imported);
  check(
    "its coordinates are 43 base64url characters, as the server demands",
    fixture.phone.publicKeyJwk.x.length === 43 && fixture.phone.publicKeyJwk.y.length === 43,
  );

  console.log(`\n${checks} checks`);
}

const mode = process.argv[2];
const path = process.argv[3];
if (mode === "--emit" && path) await emit(path);
else if (mode === "--verify" && path) await verify(path);
else {
  console.error("usage: verify-message-crypto.mjs --emit <path> | --verify <path>");
  process.exit(2);
}
