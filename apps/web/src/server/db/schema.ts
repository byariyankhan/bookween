import type { ColumnType, Generated } from "kysely";
import type { SeriesVisibility } from "@/lib/series";

type Timestamp = ColumnType<Date, Date | string, Date | string>;
// For DB-defaulted timestamp columns (`defaultTo(sql\`now()\`)` in a
// migration) that our own code sometimes sets explicitly on update.
// `Generated<Timestamp>` looks like the obvious spelling but is wrong here —
// Kysely's `Generated<S> = ColumnType<S, S | undefined, S>` plugs the same
// `S` into every slot, so `Generated<Timestamp>` ends up expecting the
// *insert/update* values to themselves be `ColumnType` objects instead of a
// plain `Date`/string. Spelling out the three slots directly is the fix.
type GeneratedTimestamp = ColumnType<Date, Date | string | undefined, Date | string>;

// Core columns managed by Better-Auth (see src/server/auth.ts), migrated by
// 0000_auth_schema.ts. dateOfBirth/gender are Better-Auth `additionalFields`
// (also configured in auth.ts) but migrated by us in 0003_user_profile_fields.ts —
// collected at signup for future content/ad personalization.
export interface UserTable {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  dateOfBirth: Timestamp | null;
  gender: string | null;
  // Presence heartbeat (0010_presence.ts) — see src/lib/presence.ts for how
  // this becomes an online/offline/"last seen" label.
  lastSeenAt: Timestamp | null;
  // NOTE: the legacy `role` column ("user" | "staff", 0026_user_role.ts)
  // is DROPPED by 0054_drop_user_role.ts — dashboard access is a fully
  // separate identity system (adminUser, 0052) and site accounts carry no
  // role concept at all.
  // Account suspension — see 0041_user_status.ts. "suspended" blocks
  // sign-in outright (auth.ts's session.create.before hook) and every
  // page route (proxy.ts); existing sessions are deleted at the moment
  // of suspension, so a suspended account has no way back in until staff
  // reinstate it. Plain text, app-enforced.
  status: Generated<"active" | "suspended">;
  statusReason: string | null;
  statusChangedAt: Timestamp | null;
  statusChangedBy: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SessionTable {
  id: string;
  userId: string;
  token: string;
  expiresAt: Timestamp;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// Better-Auth's own tables (0000_auth_schema.ts), declared minimally —
// only the columns our own code touches (the account-deletion cleanup in
// src/server/account-deletion.ts). Better-Auth manages them itself.
export interface AccountTable {
  id: string;
  userId: string;
  accountId: string;
  providerId: string;
}

export interface VerificationTable {
  id: string;
  identifier: string;
  value: string;
  expiresAt: Timestamp;
}

// App-owned tables (migrated via src/server/db/migrations).
export interface ProfileTable {
  userId: string;
  // Auto-generated internal identifier (see profile-code.ts and the signup
  // hook in src/server/auth.ts) — not a user-chosen handle, and not
  // something the user can ever edit. Used in the real profile URL,
  // `/id/{code}`.
  code: string;
  bio: string | null;
  // Long-form about text (0032_profile_about.ts) — shown on the writer
  // profile's About tab; distinct from the short header `bio`.
  about: string | null;
  // Legacy free-text location, from before 0060. Nothing writes to it any
  // more — it is the display fallback for a profile that predates the
  // structured columns below, and can be dropped once none do.
  location: string | null;
  // ISO 3166-1 alpha-2, and the ISO 3166-2 subdivision suffix within it
  // (Dhaka is "BD" + "C"). Set together or not at all — onboarding cannot
  // be finished with one of them, and the API refuses a region that does
  // not belong to the country. See src/lib/geo.ts and src/server/geo.ts.
  countryCode: string | null;
  regionCode: string | null;
  // Reader-profile interest/genre chips — see 0024_profile_interests.ts.
  // Not-null (default '{}'), editable via Settings, capped client- and
  // server-side at MAX_PROFILE_INTERESTS (src/lib/reading-interests.ts).
  interests: Generated<string[]>;
  // Onboarding reading/writing language preferences — see
  // 0031_profile_languages.ts and src/lib/languages.ts. Same shape as
  // `interests`; not read by feed/content-language filtering yet (captured
  // now, consumed later, same pattern as dateOfBirth/gender).
  languages: Generated<string[]>;
  // Set once by an approved verification decision (0030_profile_verified_category.ts,
  // POST /api/admin/verification/applications/[id]/decide) — never null→set→null
  // again, no revoke flow exists yet. Deliberately not read by publish-gating
  // or a public badge in this pass; see AI_HANDOFF.md for that follow-up.
  verifiedCategory: string | null;
  // The writer's membership price in US cents/month (0037, converted
  // BDT→USD by 0039 — USD is the platform's canonical currency, taka is
  // only a checkout-time conversion via src/lib/currency.ts). null = "No
  // Membership": the membership card doesn't render for readers at all.
  // Writer-gated in the API; no payment backend yet, so Join stays an
  // honest "not available" until one exists.
  membershipPriceUsdCents: number | null;
  // The one-time monetization introduction (0059): set the first time a
  // verified publisher opens Monetization, which is what makes every later
  // visit go straight to the earnings dashboard.
  monetizationIntroSeenAt: Timestamp | null;
  // Bookween Rewards has no opt-in: every verified publisher is enrolled
  // automatically (founder's rule, 2026-09-01 — the old rewardsJoinedAt
  // column and its join flow were removed by 0069).
  createdAt: GeneratedTimestamp;
  // 11.08 — notification types this account has switched OFF. Empty by
  // default, so an account keeps getting everything until it says
  // otherwise. Only the social types can appear here; see
  // lib/notification-prefs.ts.
  mutedNotificationTypes: Generated<string[]>;

}

// ---------------------------------------------------------------------------
// Monetization (0059). The Partner Program — thresholds, applications, staff
// approval — is gone; see the migration for the production audit that made
// dropping it safe. Access is now simply: verified publisher.
// ---------------------------------------------------------------------------

export type EarningsEntryKind =
  // The writer's share of a reader's monthly membership payment (80%,
  // lib/payments.ts) — written by the Paddle webhook, and the row's
  // description spells out the split and carries the provider transaction
  // id, so nothing is silently reduced: the math is on the row itself.
  | "membership_payment"
  // A Bookween Rewards payment, created by a staff rewards run.
  | "reward"
  // Money going back out: a refunded membership payment. Always negative.
  | "refund"
  // Anything else staff need to correct, in either direction. The audit
  // trail for a mistake is a compensating entry, never an edit.
  | "adjustment"
  // Money actually leaving: written when staff mark a withdrawal paid.
  // Always negative. Without it the ledger would record every cent coming
  // in and none going out, and a paid-out balance would return to
  // spendable the moment the request stopped counting as reserved.
  | "withdrawal";

// Append-only. Nothing in the app updates or deletes a row here, and a
// balance is a SUM over this table — which is what makes it answerable when
// a writer asks where a number came from.
export interface EarningsEntryTable {
  id: string;
  userId: string;
  kind: EarningsEntryKind;
  // Signed US cents. Negative for refunds and downward adjustments.
  amountUsdCents: number;
  description: string;
  // null = available now. A future timestamp is a pending period: counted
  // as Pending until it passes, and only then as Available.
  availableAt: Timestamp | null;
  createdByAdminId: string | null;
  createdAt: GeneratedTimestamp;
}

// A reader supporting one writer monthly. The row exists before any way to
// charge for it: the writer-facing screens are real and simply have nothing
// to list until a payment provider is chosen.
export interface MembershipTable {
  id: string;
  readerId: string;
  writerId: string;
  // Captured per membership rather than read from the writer's current
  // price — changing the price must not rewrite what an existing member pays.
  priceUsdCents: number;
  status: Generated<"active" | "canceled">;
  startedAt: GeneratedTimestamp;
  currentPeriodEnd: Timestamp | null;
  canceledAt: Timestamp | null;
  // Who bills this membership and its id there (0068) — for Paddle, the
  // subscription id. Both null for a membership no provider bills. Typed
  // as string rather than a literal union on purpose: the next provider
  // (a Bangladeshi rail) must not need a schema edit to exist.
  provider: string | null;
  providerRef: string | null;
}

// The READER's side of a charge (0070). The ledger records the writer's
// 80% share; this records what the reader was billed, which is what a
// billing history and a receipt are made of. Written by the same
// transaction.completed webhook, from fields it already reads.
export interface MembershipPaymentTable {
  id: string;
  // Null only when the charge arrived before its membership row resolved.
  membershipId: string | null;
  readerId: string;
  writerId: string;
  provider: string;
  // Unique — this is the idempotency, same shape as the ledger's [txn] guard.
  providerTransactionId: string;
  amountUsdCents: number;
  paidAt: Timestamp;
  // The provider's own receipt number when it sends one; never invented.
  invoiceNumber: string | null;
  createdAt: GeneratedTimestamp;
}

// Webhook inbox (0068). One row per provider event, keyed by the
// provider's own event id — that key is the idempotency: a redelivered
// event finds its row. processedAt null = arrived but not (successfully)
// processed; a retry may run it again.
export interface PaymentEventTable {
  id: string;
  provider: string;
  type: string;
  payloadJson: string;
  receivedAt: GeneratedTimestamp;
  processedAt: Timestamp | null;
  error: string | null;
}

// Where a payout goes. 0070 (founder's rule, 2026-09-02): the writer
// submits the full account details and staff transfer manually from the
// Payouts screen — so holderName/accountNumber/extra now hold what a
// transfer needs. Admin-eyes-only: the writer-facing API returns label +
// last4, never the stored number.
export interface PayoutAccountTable {
  id: string;
  userId: string;
  kind: "bank" | "mobile";
  // The bank or provider name the writer recognises (e.g. "Dutch-Bangla
  // Bank", "bKash").
  label: string;
  last4: string | null;
  // Null only on rows from before 0071/0072; new saves require all four.
  holderName: string | null;
  accountNumber: string | null;
  // The branch as the bank prints it, and the account's country as ISO
  // 3166-1 alpha-2 (same convention as profile.countryCode). Both are
  // required for a transfer — 0072.
  branch: string | null;
  country: string | null;
  createdAt: GeneratedTimestamp;
}

// A withdrawal reserves its amount as soon as it is requested, so the same
// balance cannot be requested twice while staff are still reviewing the
// first request. Rejection and failure release it.
export interface WithdrawalRequestTable {
  id: string;
  userId: string;
  amountUsdCents: number;
  status: Generated<"requested" | "approved" | "paid" | "rejected" | "failed">;
  payoutAccountId: string | null;
  requestedAt: GeneratedTimestamp;
  reviewedAt: Timestamp | null;
  reviewerId: string | null;
  decisionReason: string | null;
  paidAt: Timestamp | null;
}

export interface FollowTable {
  followerId: string;
  followingId: string;
  createdAt: GeneratedTimestamp;
}

// User blocks — see 0044_user_blocks.ts. Directional (blockerId blocked
// blockedId); messaging/follow/friend all check both directions.
// A pending email change — see 0065_email_change_request.ts. One row per
// account (userId is the primary key), so requesting a new change replaces
// any earlier one. `codeHash` is a SHA-256 of the emailed code, never the
// code itself.
export interface EmailChangeRequestTable {
  userId: string;
  newEmail: string;
  codeHash: string;
  expiresAt: Timestamp;
  attempts: Generated<number>;
  createdAt: GeneratedTimestamp;
}

export interface UserBlockTable {
  blockerId: string;
  blockedId: string;
  createdAt: GeneratedTimestamp;
}

// Mutual connection between two Reader profiles — see 0025_friend_requests.ts.
// One row per pair, keyed by whoever sent the request first; `status` moves
// pending -> accepted in place, never a second row. `status` is plain text
// (no DB check constraint, matching this table's general looseness), so
// "pending" | "accepted" is enforced only in application code.
export interface FriendRequestTable {
  requesterId: string;
  addresseeId: string;
  status: "pending" | "accepted";
  createdAt: GeneratedTimestamp;
  respondedAt: Timestamp | null;
}

// The DB-managed verification-category system — see
// 0042_verification_categories.ts. Categories are rows staff edit from
// /admin/verification/categories, not a hard-coded list; `slug` is the
// The CONTENT taxonomy — 0055_content_taxonomy.ts moved the founder's 14
// primary categories + topic tags from lib/taxonomy.ts into these two
// tables so the dashboard can add/edit/re-parent/delete them without a
// deploy. Slugs are permanent identities (post.primaryCategory,
// post.topicTags, profile.interests all store slugs); labels are the
// editable part. lib/taxonomy.ts keeps only display fallbacks + legacy
// maps.
export interface ContentCategoryTable {
  slug: string;
  label: string;
  sortOrder: Generated<number>;
  isActive: Generated<boolean>;
  createdAt: GeneratedTimestamp;
}

export interface ContentTopicTable {
  slug: string;
  label: string;
  primary: string;
  isActive: Generated<boolean>;
  createdAt: GeneratedTimestamp;
}

// stable identity `profile.verifiedCategory` and
// `verificationApplication.category` store. Badge icons are the one part
// that lives in code (verification-badges.tsx), keyed by slug.
export interface VerificationCategoryTable {
  slug: string;
  name: string;
  publicLabel: string;
  meaning: string;
  criteria: string;
  // Admin override for the writer profile's Services-tab label (0058);
  // null = the automatic Books/Portfolio/Services mapping.
  servicesLabel: string | null;
  isActive: Generated<boolean>;
  applicationsOpen: Generated<boolean>;
  sortOrder: Generated<number>;
  createdAt: GeneratedTimestamp;
}

// Real backing for the author-verification application flow — see
// 0027_verification_applications.ts. `status`/`category` are plain text,
// enforced in application code. The partial unique index behind this table
// (not representable in this TS interface) guarantees at most one `pending`
// row per `userId` at the database level.
export interface VerificationApplicationTable {
  id: string;
  userId: string;
  category: string;
  notes: string;
  status: "pending" | "approved" | "rejected";
  reviewerId: string | null;
  reviewedAt: Timestamp | null;
  decisionReason: string | null;
  createdAt: GeneratedTimestamp;
}

// One row per uploaded document — see 0028_verification_documents.ts.
// `applicationId` starts null (uploaded before the application it'll be
// attached to exists) and is set once POST /api/verification/applications
// verifies `uploaderId` matches the caller and attaches it. `contentType`
// is server-verified (magic-byte sniffed), not the client-claimed MIME type.
export interface VerificationDocumentTable {
  id: string;
  applicationId: string | null;
  uploaderId: string;
  storageKey: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  createdAt: GeneratedTimestamp;
}

// Append-only audit trail for the verification flow — see
// 0029_verification_audit_log.ts. Never updated/deleted by application
// code. `action`: "submitted" | "document_uploaded" | "document_viewed" |
// "approved" | "rejected" | "access_denied".
export interface VerificationAuditLogTable {
  id: string;
  applicationId: string | null;
  actorId: string;
  action: string;
  detail: string | null;
  createdAt: GeneratedTimestamp;
}

// Feature requests + problem reports from /help — see 0034_support_tickets.ts.
export interface SupportTicketTable {
  id: string;
  userId: string;
  type: "feature" | "problem";
  message: string;
  status: Generated<"open" | "closed">;
  resolverId: string | null;
  resolvedAt: Timestamp | null;
  createdAt: GeneratedTimestamp;
}

// Article/comment reports — see 0033_reports.ts. A partial unique index
// (not representable here) guarantees at most one `open` report per
// (reporterId, targetType, targetId).
export interface ReportTable {
  id: string;
  reporterId: string;
  targetType: "article" | "comment" | "conversation";
  targetId: string;
  reason: string;
  details: string;
  status: Generated<"open" | "resolved" | "dismissed">;
  resolverId: string | null;
  resolvedAt: Timestamp | null;
  createdAt: GeneratedTimestamp;
}

export interface PostTable {
  id: Generated<string>;
  authorId: string;
  slug: string;
  title: string;
  subtitle: string | null;
  content: unknown; // structured JSON document (ProseMirror/Tiptap), never HTML — see
  // docs/ARCHITECTURE.md, "Content is structured, never HTML"
  excerpt: string | null;
  categoryTags: string[];
  // Canonical taxonomy (0049, src/lib/taxonomy.ts): one broad primary slug
  // (diversity caps + displayed topic) and up to 5 fine-grained canonical
  // topic slugs (what personalization matches). categoryTags stays as a
  // [primary label] mirror for older display surfaces.
  primaryCategory: string | null;
  topicTags: Generated<string[]>;
  keywords: string[];
  language: string | null;
  coverImageUrl: string | null;
  coverImageCredit: string | null;
  // Writer-authored description of the cover picture (0061, Figma
  // 06.08). Distinct from the credit line, which says who made it.
  coverImageAlt: string | null;
  // Optional series membership (0057) — one series per post, chosen (or
  // created) in the editor. Points at `series.id`, no FK.
  seriesId: string | null;
  // 0062 — manual reading order inside the series; null = publish order.
  seriesPosition: number | null;
  // Members-only publishing (0038): "members" posts' content is withheld
  // server-side from everyone but the author (no membership-purchase
  // system exists yet to unlock it for paying readers).
  visibility: Generated<"public" | "members">;
  viewCount: Generated<number>;
  likeCount: Generated<number>;
  publishedAt: Timestamp | null;
  createdAt: GeneratedTimestamp;
  updatedAt: GeneratedTimestamp;
}

// Reach scores (0047) — recomputed by src/server/feed-ranking.ts.
export interface PostScoreTable {
  postId: string;
  score: number;
  scoreVersion: number;
  computedAt: GeneratedTimestamp;
}

// Feed impressions (0048) — how many times the home feed actually showed
// this reader this card. Per-reader suppression only; no global weight.
export interface PostImpressionTable {
  userId: string;
  postId: string;
  count: Generated<number>;
  lastShownAt: GeneratedTimestamp;
}

// Every engagement act this app records (0073). Sharing was the one it
// never did — and it is the strongest positive a reader gives, so the
// feed's affinity model was blind to it. One row per (reader, post).
export interface PostShareTable {
  userId: string;
  postId: string;
  createdAt: GeneratedTimestamp;
}

export interface BookmarkTable {
  userId: string;
  postId: string;
  createdAt: GeneratedTimestamp;
}

// Bookmark-to-folder membership — see 0035_bookmark_folder_items.ts.
export interface BookmarkFolderItemTable {
  folderId: string;
  postId: string;
  userId: string;
  createdAt: GeneratedTimestamp;
}

export interface BookmarkFolderTable {
  id: string;
  userId: string;
  name: string;
  createdAt: GeneratedTimestamp;
}

export interface CommentTable {
  id: string;
  postId: string;
  authorId: string;
  parentId: string | null;
  body: string;
  createdAt: GeneratedTimestamp;
  updatedAt: GeneratedTimestamp;
}

export interface CommentLikeTable {
  userId: string;
  commentId: string;
  createdAt: GeneratedTimestamp;
}

// One row per (post, user) — see 0017_post_reactions.ts. `post.likeCount`
// is the fast, denormalized number every card/page actually reads; this
// table is only touched by the reaction endpoint and to look up the
// current viewer's own reaction.
export interface PostReactionTable {
  postId: string;
  userId: string;
  value: "like" | "dislike";
  createdAt: GeneratedTimestamp;
}

// One row per (post, user) — a real signed-in read, unlike `postView`'s
// anonymous per-browser visitor id (see 0018_post_reads.ts). Powers the
// followed-writers sidebar's unread count; never shown as a public number.
export interface PostReadTable {
  postId: string;
  userId: string;
  // The read ladder (0046): meaningful = ≥30s active dwell + ≥40% scroll;
  // completed = reached the end of the body. Server-validated, one-shot.
  meaningfulAt: Timestamp | null;
  completedAt: Timestamp | null;
  createdAt: GeneratedTimestamp;
}

export interface NotificationTable {
  id: string;
  recipientId: string;
  actorId: string;
  type:
    | "follow"
    | "comment"
    | "like"
    | "friend_request"
    | "friend_accept"
    | "verification_approved"
    | "verification_rejected"
    | "monetization_approved"
    | "monetization_rejected"
    | "report_resolved"
    | "report_dismissed"
    | "content_removed";
  postId: string | null;
  commentBody: string | null;
  isRead: Generated<boolean>;
  createdAt: GeneratedTimestamp;
}

// Real 1:1 direct messages (0012_messages.ts) for Codex's MessagesSystem.
// `conversationParticipant` supports more than two rows per conversation at
// the schema level, but every code path that creates one only ever inserts
// exactly two — no group-chat concept exists.
export interface ConversationTable {
  id: string;
  createdAt: GeneratedTimestamp;
}

export interface ConversationParticipantTable {
  conversationId: string;
  userId: string;
  lastReadAt: Timestamp | null;
  // Message requests (0036): null while this participant hasn't accepted a
  // stranger's first contact yet — set on accept, on reply, or immediately
  // at creation when the parties are friends / the recipient follows the
  // sender.
  acceptedAt: Timestamp | null;
  // 0063 — this participant muted the thread. Per-participant on purpose:
  // one side silencing a conversation must not silence it for the other.
  mutedAt: Timestamp | null;
}

export interface MessageTable {
  id: string;
  conversationId: string;
  senderId: string;
  // Ciphertext when `encrypted`, plain text when not. The server cannot
  // tell the difference by looking, which is the point — the flag is the
  // only way to know, and it is set by the sender's client.
  body: string;
  createdAt: GeneratedTimestamp;
  // 0074. False for everything written before end-to-end encryption
  // existed: those rows cannot be converted, because nobody had a key when
  // they were written.
  encrypted: Generated<boolean>;
  // 0075 — which DEVICE sealed this message. Null means "before per-device
  // keys", and those rows decrypt through the old user-level pair instead of
  // an envelope. A reader uses it to decide which public key to derive
  // against: the sender's device when reading someone else's message, and the
  // device an envelope was addressed to when re-reading its own.
  senderDeviceId: string | null;
}

// 0075 — the per-message content key, wrapped once for each device that may
// read the message.
//
// The body itself is encrypted once and lives in message.body. Only this
// 32-byte key is repeated per device, so a long message shared with four
// devices is stored once and not four times.
export interface MessageEnvelopeTable {
  messageId: string;
  // Deliberately not a foreign key to userMessageKey: revoking a device must
  // not delete envelopes already addressed to it, or removing a device would
  // rewrite what the other participant sees in a thread.
  deviceId: string;
  wrappedKey: string;
  createdAt: GeneratedTimestamp;
}

// 0074 — the PUBLIC half of each person's message key. The private half is
// generated in the browser as a non-extractable CryptoKey and never leaves
// it, so there is no column for it and there must never be one.
export interface UserMessageKeyTable {
  userId: string;
  // 0075 — one row per DEVICE, not per person. Rows that existed before were
  // backfilled as "legacy", which the browser holding the matching private key
  // adopts so its messages stay readable.
  deviceId: Generated<string>;
  publicKeyJwk: { kty: string; crv: string; x: string; y: string };
  // A name the reader recognises on the device screen. Never invented: a
  // device that has not told us gets no name rather than a made-up one.
  label: string | null;
  createdAt: GeneratedTimestamp;
  updatedAt: GeneratedTimestamp;
  lastSeenAt: GeneratedTimestamp;
}

// Dashboard-only credential store (0052_admin_auth.ts) — deliberately NOT
// linked to `user` in any way (founder's call, 2026-08-25): admin access is
// a separate email/password whose compromise or rotation never touches a
// site account, and vice versa. Sessions are opaque random tokens in
// adminSession, checked by src/server/admin-auth.ts on every request.
export interface AdminUserTable {
  id: string;
  email: string;
  passwordHash: string;
  // TOTP second factor (0053). Nullable only to survive an admin claimed
  // between the 0052 and 0053 deploys — null means "not enrolled", and
  // admin-auth.ts refuses a full session for such an account, routing it to
  // enrollment instead. Every account created since 0053 has a secret.
  totpSecret: string | null;
  // Highest TOTP step already spent, so a code can't be replayed inside its
  // own validity window. bigint in Postgres; pg returns it as a string.
  totpLastStep: ColumnType<string | null, string | number | null, string | number | null>;
  createdAt: GeneratedTimestamp;
}

// Single-use break-glass codes shown once at enrollment (0053). SHA-256, not
// scrypt — see the migration for why a plain digest is right for a
// server-generated high-entropy secret.
export interface AdminRecoveryCodeTable {
  id: string;
  adminUserId: string;
  codeHash: string;
  usedAt: Timestamp | null;
  createdAt: GeneratedTimestamp;
}

// Failed dashboard logins, feeding the rolling lockout window (0053).
// Recorded against the submitted email whether or not it exists, so the
// lockout can't be used to probe which admin emails are real.
export interface AdminLoginAttemptTable {
  id: string;
  email: string;
  ip: string | null;
  createdAt: GeneratedTimestamp;
}

// Pending TOTP enrollment (0053) — holds the generated secret until the
// admin proves they scanned it, so abandoning the QR screen never leaves a
// half-configured account. adminUserId null = first-run claim.
export interface AdminSetupTable {
  token: string;
  adminUserId: string | null;
  email: string;
  passwordHash: string;
  totpSecret: string;
  createdAt: GeneratedTimestamp;
  expiresAt: Timestamp;
}

export interface AdminSessionTable {
  token: string;
  adminUserId: string;
  createdAt: GeneratedTimestamp;
  expiresAt: Timestamp;
}

// A writer's curated outbound service/book/portfolio card on their
// profile's third tab (0056_writer_services.ts). `url` is the external
// destination opened in a new tab; the tab's display label comes from the
// writer's verifiedCategory (lib/writer-services.ts), not stored here.
export interface WriterServiceTable {
  id: string;
  userId: string;
  title: string;
  url: string;
  coverImageUrl: string | null;
  createdAt: GeneratedTimestamp;
}

// Article series (0057) — playlist-style collections of one writer's
// posts. post.seriesId points here.
export interface SeriesTable {
  id: string;
  userId: string;
  title: string;
  // 0062 — the series screens' own fields. `visibility` hides the series,
  // never the articles in it.
  description: string | null;
  visibility: Generated<SeriesVisibility>;
  createdAt: GeneratedTimestamp;
  updatedAt: GeneratedTimestamp;
}

export interface Database {
  user: UserTable;
  adminUser: AdminUserTable;
  adminSession: AdminSessionTable;
  writerService: WriterServiceTable;
  series: SeriesTable;
  adminRecoveryCode: AdminRecoveryCodeTable;
  adminLoginAttempt: AdminLoginAttemptTable;
  adminSetup: AdminSetupTable;
  session: SessionTable;
  account: AccountTable;
  verification: VerificationTable;
  profile: ProfileTable;
  follow: FollowTable;
  userBlock: UserBlockTable;
  emailChangeRequest: EmailChangeRequestTable;
  friendRequest: FriendRequestTable;
  verificationCategory: VerificationCategoryTable;
  contentCategory: ContentCategoryTable;
  contentTopic: ContentTopicTable;
  verificationApplication: VerificationApplicationTable;
  earningsEntry: EarningsEntryTable;
  membership: MembershipTable;
  paymentEvent: PaymentEventTable;
  membershipPayment: MembershipPaymentTable;
  payoutAccount: PayoutAccountTable;
  withdrawalRequest: WithdrawalRequestTable;
  verificationDocument: VerificationDocumentTable;
  verificationAuditLog: VerificationAuditLogTable;
  report: ReportTable;
  supportTicket: SupportTicketTable;
  post: PostTable;
  bookmark: BookmarkTable;
  postScore: PostScoreTable;
  postImpression: PostImpressionTable;
  postShare: PostShareTable;
  bookmarkFolder: BookmarkFolderTable;
  bookmarkFolderItem: BookmarkFolderItemTable;
  comment: CommentTable;
  commentLike: CommentLikeTable;
  postRead: PostReadTable;
  postReaction: PostReactionTable;
  notification: NotificationTable;
  conversation: ConversationTable;
  conversationParticipant: ConversationParticipantTable;
  message: MessageTable;
  messageEnvelope: MessageEnvelopeTable;
  userMessageKey: UserMessageKeyTable;
}
