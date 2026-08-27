# Figma section → code

Which files a screen lives in, in the order the Figma file numbers them.
Written 2026-08-27, because "where do I change 04.06?" had no answer other
than reading nineteen filenames in `components/profile/` and guessing.

Keep this current when a screen moves. A map that is wrong once is worse
than no map, because it is believed.

**Where things live.** Routes are `apps/web/src/app/(public)/…`, components
`apps/web/src/components/…`, server logic `apps/web/src/server/…`. The
dashboard (`app/admin`, `components/admin`) is a separate product on its own
host and is not numbered here.

---

## 01 — Authentication

| Screen | Route | Component |
|---|---|---|
| 01.01 Log in | `/login` | `auth/auth-form.tsx` |
| 01.02 Sign up | `/signup` | `auth/auth-form.tsx` |
| 01.03 Verify email | `/verify-email` | `auth/email-otp-form.tsx` |
| 01.04–01.08 Password reset | `/forgot-password` | `auth/password-reset-flow.tsx` |
| 01.09 Code expired | (state) | `auth/email-otp-form.tsx`, `auth/password-reset-flow.tsx` |

Shared: `auth/auth-shell.tsx` (the frame all of them sit in),
`auth/auth-brand-panel.tsx` (the lg+ editorial column),
`auth/otp-input.tsx`, `lib/auth-otp.ts` (length, countdown, box-input rules).

Server: `server/auth.ts` (Better-Auth + the 7-digit OTP plugin),
`server/email.ts` (the two code emails), `app/api/auth/[...all]`.

## 02 — Onboarding

| Screen | Route | Component |
|---|---|---|
| 02.01 Interests | `/onboarding/interests` | `onboarding/interests-form.tsx` |
| 02.02 Language | `/onboarding/language` | `onboarding/language-form.tsx` |
| 02.03 Location | `/onboarding/location` | `onboarding/location-form.tsx` |

Shared: `onboarding/onboarding-shell.tsx`,
`location/location-picker.tsx` (also used by Settings and the profile's
tap-to-edit sheet), `ui/searchable-select.tsx`.

**The gate is not in any of these.** It is in `proxy.ts`, using
`lib/onboarding.ts` — a reader with an unanswered step is redirected there
from every page. Data: `lib/geo.ts`, `server/geo.ts`, `lib/geo/*.json`.

## 03 — Home & Discovery

| Screen | Route | Component |
|---|---|---|
| 03.01 Home feed | `/` | `feed/home-feed-grid.tsx` |
| 03.02 Search | `/search` | `search/search-results-page.tsx` |
| 03.03 Following feed | `/following` | `app/(public)/following/page.tsx` + `feed/followed-writers-strip.tsx` + `feed/feed-grid.tsx` |
| 03.04 Series | `/series/[id]` | `feed/feed-grid.tsx` |

The card is `feed/post-card.tsx` — **one card for the whole site** (founder,
2026-08-27): home, search, bookmarks, suggestions, profile grids. Its
loading placeholder is `ui/mobile-page-skeleton.tsx`, which has to match its
measurements.

Also here: `feed/language-prompt-banner.tsx`, `layout/sidebar.tsx` (writers
you follow), `feed/post-manage-menu.tsx` and `feed/delete-article-sheet.tsx`
(the author's own controls on a card).

Server: `server/post-preview.ts` (every DB row → card shape),
`server/feed-ranking.ts` and `server/home-feed.ts` (the Reach Engine),
`server/search.ts`.

## 04 — Profile & Account

| Screen | Route | Component |
|---|---|---|
| 04.01 Account popup | (menu) | `navigation/mobile-profile-popup.tsx` |
| 04.02/04.04 Writer profile | `/id/[code]` | `profile/writer-profile.tsx` |
| 04.03/04.05 Reader profile | `/id/[code]` | `profile/reader-profile.tsx` + `profile/reading-activity-card.tsx` |
| — My Memberships | `/memberships` | `app/(public)/memberships/page.tsx` |
| — Settings hub | `/settings` | `settings/settings-hub.tsx` |
| — Edit profile | `/settings/profile` | `settings/profile-settings-form.tsx` |
| — Account | `/settings/account` | `settings/account-settings-form.tsx` |
| — Your own profile | `/me` | redirects to `/id/{your code}` |

Each profile screen is ONE component answering two questions: the owner's
view (header "My Profile", Following count, no action buttons) and a
visitor's (the person's name, Follow+Message or Add Friend+Message). The
Figma numbering splits them into separate frames; the code does not, because
everything below the buttons is identical in both.

Writer tabs: `profile/writer-series-tab.tsx`,
`profile/writer-services-tab.tsx`.
Tap-to-edit: `profile/profile-field-sheet.tsx`.
Membership price: `profile/membership-settings-sheet.tsx`.

**Verification is its own folder** (`components/verification/`), not part of
profile — it is a review workflow that happens to end in a badge:
`verify-author-sheet` (the gate), `verify-author-application`,
`verify-author-pending`, `verify-author-submitted`, and the decision pair
`account-update-approved` / `account-update-rejected` on the shared
`account-update-sheet`. Badges: `writer-badge`, `category-badge`,
`verification-badges` (the 14 category icons).

Server: `server/verification-admin.ts`, `server/verification-storage.ts`
(the second, private R2 bucket), `server/profile-code.ts`.

### 04.06 — Friends & Connections

| Screen | Route | Component |
|---|---|---|
| 04.06.01 Friends list | `/friends` | `relationships/friends-page.tsx` |
| 04.06.02 Unfriend | (sheet) | `relationships/unfriend-sheet.tsx` |

The three relationship actions live here too — `follow-button`,
`friend-button`, `message-button`. They used to sit in `profile/`, which is
where they are *rendered*, not what they *are*.

The rule they enforce: **follow a writer, befriend a reader.** A writer
cannot receive friend requests; existing friendships survive verification.
Server: `server/friends.ts`, `app/api/follow/[userId]`,
`app/api/friends/[userId]`.

## 05 — Reading & Engagement

| Screen | Route | Component |
|---|---|---|
| 05.01 Article | `/article/[slug]` | `article/article-reading.tsx` |
| 05.02 Member-only lock | (state) | `article/membership-paywall.tsx` |
| 05.03 Comments | (in article) | `comments/comment-section.tsx` |
| 05.04 Bookmarks | `/bookmarks` | `bookmarks/bookmarks-page.tsx` |
| 05.05 Notifications | `/notifications` | `notifications/notifications-page.tsx` |
| 05.06 Report content | (sheet) | `article/report-article-sheet.tsx` |
| 05.07 My reports | `/reports` | `app/(public)/reports/page.tsx` |

Engagement bar: `article/engagement-bar.tsx` + `article/engagement-icons.tsx`
— **the only place article action icons are drawn**, so mobile and desktop
cannot disagree about them.
Reading measurement: `article/read-progress-tracker.tsx` (the ladder:
open → meaningful → completed) and `article/view-tracker.tsx`.
Notification badges: `notifications/notification-type-badge.tsx` +
`ui/notification-icons.tsx`, shared by the popup and the full page.

Server: `server/comments.ts`, `server/notifications.ts`.

## 06 — Writing

| Screen | Route | Component |
|---|---|---|
| Editor | `/write`, `/write/[id]` | `write/article-editor.tsx` |
| Drafts | `/drafts` | `drafts/drafts-list.tsx` |

## 07 — Messaging

| Screen | Route | Component |
|---|---|---|
| 07.01 Messages list | `/messages` | `messages/messages-page.tsx` |
| 07.02 Chat | `/messages/[conversationId]` | `messages/messages-page.tsx` |
| 07.03 Message request | (state of 07.02) | `messages/message-request-panel.tsx` |
| 07.04 Conversation actions | (sheet) | `messages/conversation-actions-sheet.tsx` |

The navbar popup (`messages/messages-system.tsx`) is a **different shell,
the same pieces**: `messages/conversation-row.tsx`,
`message-thread.tsx`, `message-composer.tsx`, `conversation-actions-sheet.tsx`
and `new-chat-picker.tsx` are rendered by both. Change a piece once.

Server: `server/messages.ts`. Message shapes and time formatting:
`lib/messages.ts`.

## 08 — Memberships

| Screen | Route | Component |
|---|---|---|
| 08.01 My memberships | `/memberships` | `app/(public)/memberships/page.tsx` |
| 08.05 Manage membership | `/memberships/[code]` | `app/(public)/memberships/[code]/page.tsx` |
| 08.06 Members (writer) | `/monetization/members` | `monetization/memberships-members.tsx` |
| 08.07 Membership settings | (sheet on `/id/[code]`) | `profile/membership-settings-sheet.tsx` |
| 08.08–08.10 Member-only content | (states) | `article/members-only-badge.tsx`, `article/membership-paywall.tsx` |
| 08.11 Cancel confirmation | `/memberships/[code]/cancel` | `memberships/cancel-membership.tsx` |

**08.02, 08.03, 08.04, 08.12 and 08.13 do not exist**, and that is
deliberate: they are checkout, payment, success, payment-method and billing
history, and no payment provider has been chosen. See the 08 entry in
`AI_HANDOFF.md` before building them.

Shared pieces: `memberships/membership-parts.tsx` (stat tile, status pill,
detail row, info note), `membership-row.tsx`, `membership-list.tsx` — used
by the reader's list AND the writer's, so one membership looks the same
from either side. Rules and sums: `lib/memberships.ts`. Access:
`server/membership-access.ts`.

## 09 — Monetization

| Screen | Route | Component |
|---|---|---|
| Earnings | `/monetization` | `monetization/monetization-router.tsx` |
| Rewards | `/monetization/rewards` | `monetization/bookween-rewards.tsx` |
| Withdraw | `/monetization/withdraw` | `monetization/withdrawal-request.tsx` |

Money rules: `lib/earnings.ts` and `lib/currency.ts`. The ledger is
append-only — `server/earnings.ts`; a correction is a compensating row.

## Support, legal, chrome

`/help`, `/help/report-problem`, `/help/request-feature`, `/about` →
`components/help/`. Policies → `components/legal/` + `lib/policy-content.ts`.
Navigation → `components/navigation/`. Page chrome →
`layout/mobile-page-header.tsx` (used by help, drafts and reports — it is
not a help component). The header/card/button chrome the small-screen
frames repeat is `ui/screen-shell.tsx` (`ScreenShell` + the `SCREEN_*`
class constants), shared by the series screens and 08.11.

Figma numbers these last, above `09`, but they are not one section — they
are what every section sits inside.

---

## What this map makes obvious

**There are no split mobile/desktop trees left.** Profiles (04.01/04.02),
bookmarks (05.04), the following feed (03.03), the support pages, and the
article page (05.01) each used to ship two trees with one hidden by CSS —
every reader downloaded both, and every edit had to be made twice. They are
one responsive component each now, per `docs/design/RESPONSIVE_RULES.md`. A
new screen that needs a different layout on phones does it with breakpoint
classes in one file, never a second `mobile-` component.
