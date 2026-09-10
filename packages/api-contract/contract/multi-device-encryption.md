# One key per person, and what a phone does to that

Bookween's messages are end-to-end encrypted (migration 0074). The platform
stores **exactly one public key per user**, and there is no device dimension
anywhere — not in the schema, not in the client.

That is a deliberate trade-off, not an oversight. The code says so itself, in
`apps/web/src/server/message-keys.ts`:

> Replacing rather than accumulating is the visible face of the trade-off the
> founder chose: one key per person, so a new device starts a new key and the
> old device's history stays only on the old device.

`AI_HANDOFF.md` records the same: a lost key is lost history, permanently, and
that was the founder's explicit choice on 2026-09-08.

**The trade-off was right for the web and stops being right when the app ships.**
One person realistically used one browser. A reader with a phone *and* a laptop
is not an edge case — it is the normal case for the product that is being built.

---

## The mechanism, precisely

Stated carefully because a looser version of this was written down first and was
wrong in a way that would send someone hunting for a bug that does not exist.

- `userMessageKey` has **`userId` as its PRIMARY KEY** (migration 0074), and
  `publishMessageKey` upserts with `onConflict(...).doUpdateSet(...)`. So the
  server can only ever hand a sender **one** public point per recipient.
- The private half is a **non-extractable `CryptoKey` in that browser's own
  IndexedDB** (`lib/message-key-store.ts`). Devices cannot share it even in
  principle.

Those two facts together are the limitation. It is the **schema**, not any
client behaviour.

`ensureKeyPublished` runs from one call site
(`lib/use-message-encryption.ts:82`), inside an effect gated on
`if (!userId || !conversationId) return`. So it fires when a **conversation is
opened or switched** — not on every mount, and never at all for a signed-in
reader who has not opened a thread. Because the navbar's `MessagesSystem` is
rendered per page and restores `bookween-active-chat` from `sessionStorage`, it
does re-fire on most navigations *for a reader who has a chat open*.

**And the devices do not fight.** The 10s/60s recheck loop only ever `GET`s the
peer's key; it never re-POSTs. So the behaviour is a stable **last-writer-wins**:
the most recent device to open a thread owns the row, and the older device
**silently loses the ability to read anything encrypted after that moment.**

Silent and one-directional is worse to live with than a visible fight. There is
no error, no banner, and nothing in the older device's UI that says what
happened — its next incoming message simply renders as "This message can't be
opened on this device."

## What this means the day the Android app ships

A reader who has the app and also uses bookween.com in a browser will, on
opening a thread in whichever they used last, take ownership of the key. From
then on the other one cannot read new messages.

There is no partial mitigation worth building. Any fix is a product decision:

1. **Accept it, and say so.** Keep one key, and tell the reader plainly — at
   sign-in on a second device, and in the thread — that messages are readable
   only on the device they were sent to. Honest, cheap, and a real limitation on
   a messaging product.

2. **A device dimension in the schema.** `userMessageKey` becomes
   `(userId, deviceId)`; a sender fetches *all* of a recipient's active device
   keys and encrypts the message once per device. This is how every
   multi-device E2E messenger works. Costs: a migration, a fan-out on every
   send, a device list the reader manages, and a rule for what happens when a
   device is removed. It does **not** give the new device the old device's
   history — nothing can, because the server never had the plaintext.

3. **A key the reader can carry**, protected by a passphrase they choose, so a
   second device can import it. Restores history and makes the reader's
   passphrase the thing that protects every message they have ever received —
   which is a different security model, and squarely the founder's call rather
   than an implementation detail.

**DECIDED, 2026-09-08 (founder): option 2 — per-device keys. One reader may use
the web, Android and, later, iOS at the same time.**

### What that requires

1. **`userMessageKey` gains a device dimension.** The primary key becomes
   `(userId, deviceId)` rather than `userId`, so a reader has as many rows as
   they have devices. `deviceId` is minted by the client and stored beside the
   private key in the same place — IndexedDB in a browser, the Keystore or
   Keychain in an app — so a device cannot lose its id while keeping its key.
   `publishMessageKey` stops being an upsert-over-the-user and becomes an
   upsert-over-the-pair; nothing else about it changes.

2. **A sender encrypts once per recipient device.** `getConversationKey` returns
   a *list*, and `encryptMessage` runs over it, producing one ciphertext per
   device. This is how every multi-device end-to-end messenger works, and there
   is no cheaper shape: a message readable by two devices was encrypted twice.

3. **The message row has to hold several ciphertexts.** Today `message.text`
   holds one. The natural shape is a child table keyed by
   `(messageId, deviceId)`, which also makes "this device was authorized after
   the message was sent" a missing row rather than a decryption failure — a
   difference the UI needs, because the two deserve different words.

4. **A device list the reader can see and revoke from.** The same screen the
   `authentication.md` decision already requires for sessions, and it should be
   one screen rather than two: a reader thinks in devices, not in sessions and
   keys separately. Revoking a device deletes its key row, and messages sent
   afterwards are simply not encrypted to it.

5. **Fan-out has a ceiling.** A reader with many devices multiplies every send.
   Cap the number of active keys per user, and retire the least recently seen
   when the cap is reached — decided before it is a production incident, not
   after.

### Forward-only access is the point, not a shortfall

**A newly authorized device reads forward, never backward.** It receives
envelopes for messages sent after it was authorized and for none before.

This is deliberate and it is a security property. Authorizing a device grants a
window that opens at that moment; it does not hand over a conversation's whole
history. So a device added by someone who briefly has a reader's account — or a
device the reader authorizes and later regrets — cannot reach back into anything
said before it existed.

The alternative would be to re-wrap history for each new device, and that is the
feature this design refuses. It would mean a device compromised tomorrow reads
everything from before it was ever authorized, which is a strictly worse
position than the one this scheme takes.

**So it is not tracked as a gap and must not be "fixed".**

What the device screen says: authorizing a device opens a window from now on.
Stated as what the reader has turned on, not as an apology for an empty thread.

**Built, 2026-09-10.** The routes are `GET /api/v1/me/devices` and
`DELETE /api/v1/me/devices/{deviceId}`. The screen is
`apps/android/.../MessagePanels.kt#DevicesScreen` in the app (Settings → Data &
Privacy → Your devices) and `/settings/devices` on the site, reached from the
same row. Both carry the same two sentences — the forward-only window and the
ten-device cap — because what a reader is told about a security property must
not depend on which client they are holding.

Migrating existing readers is not affected: everyone with a key today has one
device's worth of it, it becomes their first authorized device, and nothing they
can already read becomes unreadable.

### Order of work

The schema change and the fan-out are Phase 1 and they gate the Android
messaging work — building the app against the single-key shape and migrating
later would mean shipping a version whose messages the next version cannot read.
The device list can follow; the cap should not.

## Not to be confused with

- **Push notifications.** They are unaffected: the payload never carried message
  text and cannot, because the server has no key at all. See
  `push-notifications.md`.
- **The live stream.** Unaffected — it carries the same ciphertext the database
  holds.
- **Messages written before 0074.** Still plaintext, still readable everywhere,
  and `message.encrypted` is the honest record of which is which.
