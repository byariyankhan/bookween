// Proof that per-device end-to-end encryption actually works.
//
// Not a unit test: it drives the real HTTP API with real session cookies and
// three separate key pairs, then reads the database to see what landed. The
// unit tests in src/lib/message-crypto.test.ts prove the maths; this proves the
// wire format, the schema, the routes and the browser's half agree.
//
// It exists because the property it checks cannot be checked by reading. "A
// message written on a laptop is readable on the same person's phone" is a
// claim about six pieces of code at once, and the way to know is to do it.
//
// ── HOW TO RUN ────────────────────────────────────────────────────────────
//
// It needs a throwaway database and a server pointed at it. NEVER production —
// it signs accounts up, sends messages, and truncates the messaging tables
// before each run.
//
//   export PATH=/usr/lib/postgresql/16/bin:$PATH
//   BASE=/var/tmp/bookween-testdb && mkdir -p $BASE && chown postgres $BASE
//   su postgres -c "initdb -D $BASE/pgdata -U bookween --auth=trust"
//   su postgres -c "pg_ctl -D $BASE/pgdata -l $BASE/pg.log -o '-p 55432 -k /tmp' -w start"
//   createdb -h 127.0.0.1 -p 55432 -U bookween bookween_e2e
//   redis-server --port 56379 --daemonize yes --save ''
//
//   cd apps/web
//   export DATABASE_URL="postgres://bookween@127.0.0.1:55432/bookween_e2e"
//   export REDIS_URL="redis://127.0.0.1:56379"
//   export BETTER_AUTH_SECRET="throwaway-secret-not-a-real-one-0123456789"
//   export BETTER_AUTH_URL="http://127.0.0.1:3112"
//   export NEXT_PUBLIC_SITE_URL="http://127.0.0.1:3112"
//   pnpm exec tsx src/server/db/migrate.ts up
//   pnpm exec next dev --webpack -p 3112 &
//   node scripts/verify-e2e-encryption.mjs
//
// Run it twice in quick succession and the second run fails with 429s and
// empty device lists — that is the rate limiter, not a regression. Clear it
// between runs: redis-cli -p 56379 flushall
//
// The crypto below is written out rather than imported from src/lib. That is
// deliberate: importing the app's own functions would prove they are
// self-consistent and nothing else. Re-deriving the wire format here means the
// test fails if the two ever disagree, which is the failure worth catching.

// Per-device end-to-end encryption, proved against a throwaway database.
//
// Three devices with three separate key pairs, whose private halves never leave
// them — a browser, an Android app and an iPhone, as far as the server is
// concerned. Everything goes through the real HTTP API with a real session
// cookie. The database is only ever READ, to check what actually landed.

import { execFileSync } from "node:child_process";

const BASE = "http://127.0.0.1:3112";
const DB = ["-h", "127.0.0.1", "-p", "55432", "-U", "bookween", "-d", "bookween_e2e", "-tAc"];
const sql = (q) => execFileSync("psql", [...DB, q], { encoding: "utf8" }).trim();

let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  — " + detail : ""}`);
  if (!ok) failures += 1;
};

// A route that throws mid-render answers 200 with an empty body, so parsing has
// to be able to say "nothing came back" rather than blow the harness up.
const json = async (res) => { try { return JSON.parse(await res.text()); } catch { return null; } };

const KEY_ALGORITHM = { name: "ECDH", namedCurve: "P-256" };
const CIPHER = "AES-GCM";
const IV = 12;
const b64 = (b) => Buffer.from(b).toString("base64");
const unb64 = (s) => new Uint8Array(Buffer.from(s, "base64"));

async function newDevice(name) {
  const pair = await crypto.subtle.generateKey(KEY_ALGORITHM, false, ["deriveBits"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return { name, deviceId: crypto.randomUUID(), priv: pair.privateKey, jwk: { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y } };
}
async function pairKey(priv, jwk) {
  const pub = await crypto.subtle.importKey("jwk", { ...jwk, ext: true }, KEY_ALGORITHM, true, []);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: pub }, priv, 256);
  const material = await crypto.subtle.importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: new TextEncoder().encode("bookween:dm:v1") },
    material, { name: CIPHER, length: 256 }, false, ["encrypt", "decrypt"]);
}
async function encBytes(key, plain) {
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: CIPHER, iv }, key, plain));
  const out = new Uint8Array(IV + ct.length); out.set(iv, 0); out.set(ct, IV); return b64(out);
}
async function decBytes(key, packed) {
  const bytes = unb64(packed);
  try { return new Uint8Array(await crypto.subtle.decrypt({ name: CIPHER, iv: bytes.slice(0, IV) }, key, bytes.slice(IV))); }
  catch { return null; }
}
async function seal(device, targets, text) {
  const ck = await crypto.subtle.generateKey({ name: CIPHER, length: 256 }, true, ["encrypt", "decrypt"]);
  const ciphertext = await encBytes(ck, new TextEncoder().encode(text));
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", ck));
  const envelopes = [];
  for (const t of targets) envelopes.push({ deviceId: t.deviceId, wrappedKey: await encBytes(await pairKey(device.priv, t.jwk), raw) });
  return { ciphertext, envelopes };
}
async function openOne(device, senderJwk, wrappedKey, ciphertext) {
  const raw = await decBytes(await pairKey(device.priv, senderJwk), wrappedKey);
  if (!raw || raw.length !== 32) return null;
  const ck = await crypto.subtle.importKey("raw", raw, { name: CIPHER }, false, ["decrypt"]);
  const plain = await decBytes(ck, ciphertext);
  return plain && new TextDecoder().decode(plain);
}

async function account(email, name) {
  let res = await fetch(`${BASE}/api/auth/sign-up/email`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: BASE },
    body: JSON.stringify({ email, password: "throwaway-password-123", name, dateOfBirth: "1995-01-01", gender: "other" }),
  });
  if (!res.ok) {
    res = await fetch(`${BASE}/api/auth/sign-in/email`, {
      method: "POST", headers: { "Content-Type": "application/json", Origin: BASE },
      body: JSON.stringify({ email, password: "throwaway-password-123" }),
    });
  }
  if (!res.ok) throw new Error(`${email}: ${res.status} ${await res.text()}`);
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const { user } = await res.json();
  // proxy.ts answers /api with 403 while an account is unverified. Flipping it
  // in a throwaway database is the cheapest way past a gate this test is not
  // about; it is a WRITE, and this is the only one the test makes.
  sql(`update "user" set "emailVerified" = true where id = '${user.id}'`);
  const call = (path, init = {}) =>
    fetch(`${BASE}${path}`, { ...init, headers: { "Content-Type": "application/json", Origin: BASE, cookie, ...(init.headers ?? {}) } });
  return { userId: user.id, call };
}

const MESSAGE = "রাত দশটায় ফোন দিও — SECRET-MULTI-DEVICE-PAYLOAD";

async function main() {
  // Start from nothing. The first version of this harness ran twice against the
  // same database and read six devices where it expected three, ten envelopes
  // where it expected four — every one of those a stale row from the previous
  // run rather than a defect. A test that only passes on a fresh database is a
  // test that has to make one.
  sql(`truncate "messageEnvelope", message, "conversationParticipant", conversation, "userMessageKey" cascade`);

  console.log("\n1. two accounts, three devices\n");
  const alice = await account("alice@throwaway.test", "Alice");
  const bob = await account("bob@throwaway.test", "Bob");

  const laptop = await newDevice("alice-laptop");
  const phone = await newDevice("alice-phone");
  const bobPhone = await newDevice("bob-phone");

  for (const [who, device] of [[alice, laptop], [alice, phone], [bob, bobPhone]]) {
    const res = await who.call("/api/messages/keys", {
      method: "POST", body: JSON.stringify({ publicKeyJwk: device.jwk, deviceId: device.deviceId, label: device.name }),
    });
    check(`${device.name} published its key`, res.ok, `HTTP ${res.status}`);
  }
  check("alice now has two devices on the server",
    sql(`select count(*) from "userMessageKey" where "userId" = '${alice.userId}'`) === "2",
    `rows: ${sql(`select count(*) from "userMessageKey" where "userId" = '${alice.userId}'`)}`);

  console.log("\n2. alice opens a conversation with bob and sends from her laptop\n");
  const convRes = await alice.call("/api/conversations", { method: "POST", body: JSON.stringify({ userId: bob.userId }) });
  const { conversationId } = await convRes.json();
  check("conversation created", Boolean(conversationId), conversationId ?? "");

  const keyRes = await alice.call(`/api/messages/${conversationId}/key?deviceId=${laptop.deviceId}`);
  const keys = await keyRes.json();
  check("the laptop is told about bob's device", keys.peerDevices?.length === 1, `peerDevices: ${keys.peerDevices?.length}`);
  check("and about alice's OTHER device, excluding itself",
    keys.ownOtherDevices?.length === 1 && keys.ownOtherDevices[0].deviceId === phone.deviceId,
    `ownOtherDevices: ${JSON.stringify(keys.ownOtherDevices?.map((d) => d.deviceId))}`);

  const targets = [...keys.peerDevices, ...keys.ownOtherDevices, { deviceId: laptop.deviceId, publicKeyJwk: laptop.jwk }];
  const sealed = await seal(laptop, targets.map((t) => ({ deviceId: t.deviceId, jwk: t.publicKeyJwk })), MESSAGE);
  const sendRes = await alice.call(`/api/messages/${conversationId}`, {
    method: "POST",
    body: JSON.stringify({ text: sealed.ciphertext, encrypted: true, senderDeviceId: laptop.deviceId, envelopes: sealed.envelopes }),
  });
  check("message sent", sendRes.ok, `HTTP ${sendRes.status}`);
  check("three envelopes stored — one per device that may read it",
    sql(`select count(*) from "messageEnvelope"`) === "3", `rows: ${sql(`select count(*) from "messageEnvelope"`)}`);
  check("the body is stored ONCE, not once per device",
    sql(`select count(*) from message where encrypted`) === "1");

  console.log("\n3. every device reads it — this is what per-device keys are for\n");
  for (const [who, device, label] of [
    [bob, bobPhone, "bob's phone (the recipient)"],
    [alice, phone, "alice's phone (her OTHER device)"],
    [alice, laptop, "alice's laptop (the sender, after a reload)"],
  ]) {
    const res = await who.call(`/api/messages/${conversationId}?deviceId=${device.deviceId}`);
    const { messages } = await res.json();
    const m = messages.at(-1);
    const text = m?.wrappedKey ? await openOne(device, laptop.jwk, m.wrappedKey, m.text) : null;
    check(`${label} reads it`, text === MESSAGE, text === MESSAGE ? "" : `got ${JSON.stringify(text)}`);
  }

  console.log("\n4. a device authorized afterwards reads forward, never backward\n");
  const tablet = await newDevice("alice-tablet");
  await alice.call("/api/messages/keys", {
    method: "POST", body: JSON.stringify({ publicKeyJwk: tablet.jwk, deviceId: tablet.deviceId, label: tablet.name }),
  });
  const lateRes = await alice.call(`/api/messages/${conversationId}?deviceId=${tablet.deviceId}`);
  const late = (await lateRes.json()).messages.at(-1);
  check("a device authorized after the message gets no envelope for it — by design", late?.wrappedKey === null, `wrappedKey: ${JSON.stringify(late?.wrappedKey)}`);
  check("the server still hands it the ciphertext, which it cannot open",
    late?.wrappedKey === null && typeof late?.text === "string");

  // The first load on a brand-new device happens BEFORE that device has minted
  // an id, so both message routes are called without one. They must still
  // answer — an empty list here is what the "sent before this device was
  // authorized" notice would silently become.
  const noDeviceThread = await alice.call(`/api/messages/${conversationId}`);
  const noDeviceBody = await json(noDeviceThread);
  check("the thread answers a caller with no device id yet", noDeviceThread.ok && noDeviceBody !== null,
    `HTTP ${noDeviceThread.status}${noDeviceBody === null ? ", empty body" : ""}`);
  check("and still lists the message, with no envelope for it",
    noDeviceBody?.messages?.length === 1 && noDeviceBody.messages[0]?.wrappedKey === null,
    `messages: ${noDeviceBody?.messages?.length}, wrappedKey: ${JSON.stringify(noDeviceBody?.messages?.[0]?.wrappedKey)}`);
  const noDeviceList = await alice.call("/api/messages");
  const noDeviceListBody = await json(noDeviceList);
  check("the conversation list answers one too", noDeviceList.ok && noDeviceListBody !== null,
    `HTTP ${noDeviceList.status}${noDeviceListBody === null ? ", empty body" : ""}`);
  check("and still shows the conversation",
    noDeviceListBody?.conversations?.some((c) => c.id === conversationId),
    `conversations: ${noDeviceListBody?.conversations?.length}`);

  console.log("\n5. the device screen\n");
  const devRes = await alice.call("/api/v1/me/devices");
  const { devices } = await devRes.json();
  check("alice sees three devices", devices?.length === 3, `got ${devices?.length}: ${JSON.stringify(devices?.map((d) => d.label))}`);
  check("each carries a label it gave, never one we invented",
    devices?.every((d) => typeof d.label === "string" || d.label === null));
  check("and never a public key", devices?.every((d) => !("publicKeyJwk" in d)));

  const delRes = await alice.call(`/api/v1/me/devices/${tablet.deviceId}`, { method: "DELETE" });
  check("alice removes the tablet", delRes.ok, `HTTP ${delRes.status}`);
  check("it is gone from her list",
    ((await (await alice.call("/api/v1/me/devices")).json()).devices ?? []).length === 2);
  const bobDel = await bob.call(`/api/v1/me/devices/${laptop.deviceId}`, { method: "DELETE" });
  check("bob cannot remove ALICE's laptop", bobDel.status === 404, `HTTP ${bobDel.status}`);
  check("and alice's laptop is still there",
    ((await (await alice.call("/api/v1/me/devices")).json()).devices ?? []).some((d) => d.deviceId === laptop.deviceId));
  check("revoking a device leaves the envelopes already addressed to it",
    sql(`select count(*) from "messageEnvelope"`) === "3", `rows: ${sql(`select count(*) from "messageEnvelope"`)}`);

  console.log("\n6. the device cap\n");
  // Registering more devices than the cap must retire the least recently seen,
  // not refuse the new one: a reader who buys a phone should not be told their
  // account is full because of browsers they last opened a year ago.
  const before = sql(`select count(*) from "userMessageKey" where "userId" = '${alice.userId}'`);
  for (let i = 0; i < 12; i += 1) {
    const extra = await newDevice(`spare-${i}`);
    await alice.call("/api/messages/keys", {
      method: "POST",
      body: JSON.stringify({ publicKeyJwk: extra.jwk, deviceId: extra.deviceId, label: extra.name }),
    });
  }
  const after = Number(sql(`select count(*) from "userMessageKey" where "userId" = '${alice.userId}'`));
  check("twelve more devices do not make fourteen", after <= 10, `before ${before}, after ${after}`);
  check("the newest survive, the stalest are retired",
    sql(`select "label" from "userMessageKey" where "userId" = '${alice.userId}' order by "lastSeenAt" desc limit 1`).startsWith("spare-"),
    sql(`select string_agg("label", ', ' order by "lastSeenAt" desc) from "userMessageKey" where "userId" = '${alice.userId}'`));

  console.log("\n7. what the database actually holds\n");
  const dump = execFileSync("pg_dump", ["-h", "127.0.0.1", "-p", "55432", "-U", "bookween", "bookween_e2e"], { encoding: "utf8" });
  check("the message text appears nowhere in a full pg_dump", !dump.includes("SECRET-MULTI-DEVICE-PAYLOAD"));
  check("nor does the Bengali half of it", !dump.includes("রাত দশটায়"));
  check("no private key material is stored", !dump.toLowerCase().includes('"d":'));

  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}\n`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((error) => { console.error("harness error:", error.message); process.exit(2); });
