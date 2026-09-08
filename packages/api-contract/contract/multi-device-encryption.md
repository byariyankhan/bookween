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

Option 2 is the one that matches what the apps are being built to do. Option 1
is the one that ships without a migration. Nothing here should be chosen by
whoever writes the code.

## Not to be confused with

- **Push notifications.** They are unaffected: the payload never carried message
  text and cannot, because the server has no key at all. See
  `push-notifications.md`.
- **The live stream.** Unaffected — it carries the same ciphertext the database
  holds.
- **Messages written before 0074.** Still plaintext, still readable everywhere,
  and `message.encrypted` is the honest record of which is which.
