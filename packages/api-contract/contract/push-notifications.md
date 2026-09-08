# Push notifications

Nothing in this repository sends a push notification. There is no device table,
no FCM, no APNs, no service worker, no web-push key — verified by searching the
whole tree for every one of those names and finding none, and by listing all 39
tables and finding nothing device-shaped.

That is not an oversight. Notifications are in-app only on purpose, the
founder's call of 2026-09-07: the email budget is small, so a reader learns
about a reply by coming back to the site. `AI_HANDOFF.md` says so, and says not
to "fix" it by wiring Resend into `createNotification`.

A phone changes the calculation, and only for one thing. A reader who is not
looking at the site cannot be told a message arrived, and a messaging product
where the other person finds out tomorrow is not a messaging product. So push
exists for **messages first**, and for the rest only if the founder wants it.

---

## The part that already fits

`createNotification` writes one of eleven types — `follow`, `comment`, `like`,
`friend_request`, `friend_accept`, `verification_approved`,
`verification_rejected`, `report_resolved`, `report_dismissed`,
`content_removed`, plus two legacy types kept so old rows still render. It
already respects `profile.mutedNotificationTypes`, and a muted type is **not
written at all** rather than written and hidden — because a notification that
exists but is never shown still lights up a badge somewhere eventually.

Push must inherit that rule exactly. A type the reader switched off produces no
row and therefore no push, with no second preference system to disagree with the
first. `/api/user/notification-settings` is already where that is edited.

## The part that does not exist at all

**A message is not a notification.** There is no `message` type in that union
and there should not be one — a message already has a conversation, an unread
count and a live channel; adding a notification row per message would double
every write on the hottest path in the product.

So the message push is its own path: the same place that publishes a
`ConversationEvent` to Redis also asks for a push to be delivered to the
recipient's devices. One send, no new table on the message side.

## What a push may say, and why it says so little

The message body cannot be in the push. Not "should not" — **cannot**. Messages
are end-to-end encrypted (migration 0074): the server holds ciphertext and
public points, and has no key. It could not put the text in a notification if it
wanted to.

Which lands exactly where the founder asked:

    New message from John

That is the whole payload, and it is honest. On both platforms the notification
carries only what the server can actually know:

    {
      "type": "message",
      "conversationId": "...",
      "senderName": "John",
      "senderAvatarUrl": "...",
      "sentAt": "..."
    }

No `text`. No preview. A client that wants more opens the thread and decrypts it
on the device, which is the only place the key exists.

**This must be written down rather than assumed**, because the obvious future
request — "show the first line in the notification" — is not a feature request.
It is a request to break the encryption, and the answer has to be the same in
six months as it is today.

## What has to be built

1. **A device table.** One row per install, not per user: `userId`, `platform`
   (`android` | `ios`), the provider token, an app build number, `lastSeenAt`.
   A user has several; a device belongs to one user at a time.
2. **Registration and removal endpoints.** A token is registered on sign-in and
   **removed on sign-out** — a token left behind sends the next person's
   notifications to the previous owner's phone, which on a shared handset is a
   privacy failure, not a bug.
3. **Token rotation handling.** Both providers rotate tokens and both report
   dead ones. A token reported as unregistered is deleted immediately; kept, it
   becomes a permanent error in every send.
4. **A sender.** Fan-out to a user's devices, failures swallowed the way
   `publishConversationEvent` swallows them: a message written to Postgres is
   delivered whether or not the push succeeds. Push is a courtesy, never the
   delivery mechanism.
5. **A badge count the app can trust.** Both platforms want a number, and neither
   will compute one for you.

## What the apps must handle

- **A push is a hint, not data.** Tapping it opens the thread and the thread
  fetches; the notification's contents are never the source of truth.
- **Duplicate delivery.** Both providers can deliver twice. `conversationId`
  plus `sentAt` is enough to collapse them.
- **Arrival while the app is in the foreground.** Neither platform shows a
  notification by default in that case, and it should not: the message is
  already on screen through the live stream.
- **Permission refused.** On both platforms the reader may say no, and on iOS
  they are asked once. The app must work fully without push, since the live
  stream still covers every case where the app is open.

## Deliberately unresolved

Whether the other ten notification types get push at all is a product question,
not a technical one. The machinery above serves them at no extra cost, but a
product whose position is "we do not interrupt you" should decide that on
purpose rather than inherit it from the messaging work.
