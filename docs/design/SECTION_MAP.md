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

Shared: `auth/auth-shell.tsx` (the frame all of them sit in, both
breakpoints), `auth/otp-input.tsx`, `lib/auth-otp.ts` (length, countdown,
box-input rules), and the form controls in `ui/field.tsx` /
`ui/form-button.tsx`.

The desktop frames (847:2) are the mobile column at a wider measure — a
centred 496px column, 656px on sign-up — and **drop the editorial left
panel entirely**. `auth/auth-brand-panel.tsx` and its four modes of copy
are deleted rather than left rendering at a width nobody draws; the shell
no longer takes a `panel` prop. Two token deltas the frames introduce were
NOT adopted, so a screen cannot grow a one-off hex: they draw input
surfaces at `#121216` (the token is `--color-input` `#0e0e12`) and
labels/subtitles/placeholders at `#8e918e` (the tokens are
`--color-text-secondary` / `--color-text-muted`). Founder's call whether
those become the real values.

Server: `server/auth.ts` (Better-Auth + the 7-digit OTP plugin),
`server/email.ts` (the two code emails), `app/api/auth/[...all]`.

## 02 — Onboarding

| Screen | Route | Component |
|---|---|---|
| 02.01 Interests | `/onboarding/interests` | `onboarding/interests-form.tsx` |
| 02.02 Language | `/onboarding/language` | `onboarding/language-form.tsx` |
| 02.03 Location | `/onboarding/location` | `onboarding/location-form.tsx` |

Shared: `onboarding/onboarding-shell.tsx`. Like 01, the desktop frames
(847:3) drop the editorial panel — its three modes of copy are deleted, not
hidden — and size the centred column to each step's content: 884px
interests, 764px language, 556px location, keyed off the shell's `step`
prop. The step indicator and the background book mark are kept at both
widths although the frames draw neither; the frames' 48px primary action
loses to the auth frames' 52px, because `ui/form-button.tsx` is one
component for both sections.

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
| 03.02 Search | `/search` | `search/search-results-page.tsx` (03.03 on the desktop page) |
| 03.03 Following feed | `/following` | `app/(public)/following/page.tsx` + `feed/followed-writers-strip.tsx` + `feed/feed-grid.tsx` (03.02 on the desktop page) |
| 03.04 Series | `/series/[id]` | `feed/feed-grid.tsx` |

The card is `feed/post-card.tsx` — **one card for the whole site** (founder,
2026-08-27): home, search, bookmarks, suggestions, profile grids. Its
loading placeholder is `ui/mobile-page-skeleton.tsx`, which has to match its
measurements.

**Desktop (847:4).** The desktop frames number these differently — 03.01 is
the home feed, 03.02 the *following* feed, 03.03 search — and they change
the layout around the card, never the card itself: 890:29 is the mobile card
at exactly 1.4x on every measurement (radius 16.8, avatar 50.4, title
19.6/28), a scaled paste rather than a second card design. So section 03 is
layout only.

- **Four across on a wide screen, not the frames' three** (founder,
  2026-08-28). `FEED_GRID_COLUMNS` keeps its `2xl:grid-cols-4` step, and
  1536 is measured rather than inherited: four columns fit the real card
  without clipping from exactly 1536 up (296px cards); at 1440 (272px) the
  stats row loses 17px of the date and at 1280 (232px) it loses 57px. Four
  on a smaller screen means the stats row has to give something up first.
  `FeedGrid`'s `maxColumns={3}` stays for genuinely narrower containers —
  the profile column and a series page.
- **The home feed is unchanged from before the pass** — the 252px rail plus
  a full-measure feed. 890:2 draws neither: no sidebar, and the feed capped
  at a centred 1600px column. Both were tried and both were overruled
  (founder, 2026-08-28): the rail stays because with the navbar frozen its
  "Writers you follow →" heading is the only desktop way into `/following`,
  and the cap came out because it left a wide screen with a large empty
  gutter beside the cards. **So section 03's surviving change is the search
  screen, not this one.**
- **Search drops the Tags tab and the Related-Tags / Writers-to-Follow
  sidebar** (890:157 draws two pills and a full-measure column), and gains a
  back button, a 720px search bar and the result count on its own line.
  `searchTags` and the API's `tags` field are untouched; nothing renders
  them. **Also the founder's to reverse.**
- **The navbar is settled and is not a design question any more.** The two
  frames disagree with each other — 890:3 draws five centre text links
  (Home / Search / Write / Messages / Following) and no search box; 896:2 a
  360px search box and no links. **Founder, 2026-08-28: the desktop navbar
  is the one that was already there, and that is permanent.** So `navbar.tsx`
  follows neither frame and takes no new entries — including the Following
  entry both frames name. That is what keeps the home sidebar alive above:
  the bar cannot carry the link, so the rail has to.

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
view (header "My Profile", no action buttons) and a visitor's (the person's
name, Follow+Message or Add Friend+Message). The Figma numbering splits them
into separate frames; the code does not, because everything below the
buttons is identical in both.

**The desktop frames prove that outright.** 04.02/04.04 are 909:123 /
269:1254 and 04.03/04.05 are 909:325 / 442:27 — within each pair the
`profile-main-scroll` column is byte-identical (writer 900 at x=510, reader
1100 at x=410), and the owner frames mark `actions`, `membership-cta-card`
and the third `stat-item` (Following) `hidden="true"` rather than redrawing
the screen without them. Four frames, two screens, two states.

Desktop geometry, measured on the built pages, not assumed:

| | reader | writer |
|---|---|---|
| column | 1100 at x=410 | 900 at x=510 |
| title row | 60px, 32px under the nav | 36px, 16px under the nav |
| avatar | 160px | 120px |
| stats | — | beside the avatar, Articles + Followers |
| actions | 141 + 127, right edge of the column | 92 + 110, right edge |

The writer header is a **grid**, not a stack: on a phone the owner's stats
are a card under the bio and a visitor's sit beside the photo, while both
desktop frames put them beside the photo. That is one node moved by
`order`/explicit placement, never two copies of the same two numbers — the
split-tree pattern this project spent a whole pass deleting.

`main` is capped at the frame width **plus its own 48px of padding**
(1148 / 948 with `md:px-6`), so the content column measures exactly what the
frame draws while a 800-1100px window still gets a gutter.

04.01 has no desktop frame of its own — 680:2 is the mobile sheet, and the
desktop account menu is the navbar's own dropdown (269:1832, built in an
earlier pass). 04.07 Services — Desktop (557:8 / 557:67) was drawn as an
explicit draft ("take the idea") and `writer-services-tab` was built from it
then; it renders correctly at the 900px measure and was not redrawn here.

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

909:438 is the desktop friends screen: a 1200px column at x=360 holding the
title row, a full-width search bar, and then **two panels side by side** —
requests at 520, the friends list at 620, 60px apart. Below md they stack,
which is the phone frame. Two things the frame draws that are deliberately
absent: a "See All" on the requests header (every pending request renders
inline, so there is no second page for it to lead to) and `@handle` lines
under each name (Bookween has no handle concept).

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

Save + Share: `article/article-actions.tsx` — one component, two placements.
234:16 puts the pair in the phone's own sticky header, 975:83 puts it at the
right of the desktop byline; both instances share one bookmark state through
`lib/use-article-bookmark.ts`, so the two Saves on a page cannot disagree.
(It was `mobile-article-toolbar.tsx` until the desktop frame drew it too.)

Engagement bar: `article/engagement-bar.tsx` + `article/engagement-icons.tsx`
— **the only place article action icons are drawn**, so mobile and desktop
cannot disagree about them.

**Nothing sits under the bar.** Two feed controls did — "Not interested" on
the card and "Show again" / "Show me more-or-less" here — and 0073 removed
both (founder's call, 2026-09-07): the feed reads what a reader DOES, so a
control asking them to state it in words is a question with a cost and no
new answer. Every button in the bar is now also a personalization signal —
like, dislike, comment, save, share — and Share additionally pings
`POST /api/articles/{id}/share` through `lib/share-article.ts`, which both
Share buttons on the page call for the same reason both Saves share one
hook. Do not add a "tune my feed" control back here without reading that
handoff entry first.

### Desktop geometry (847:6, redrawn 2026-08-28)

| Screen | Frame | Column |
|---|---|---|
| 05.01 Article | 519:4 | reading column **752** + rail **304**, centred |
| 05.02 Comments | 963:2 | the article's own column; 963:2 is the row spec |
| 05.03 Report | 963:104 | **620** dialog, six single-column 46px rows |
| 05.04 Notifications | 975:2 | **820x920** panel hanging off the bell's right edge |
| 05.05 Saved | 963:218 | **1000** column at x=460 |

Three things the frames deliberately leave out, because they are already
decided: the **related cards** and the **bookmark cards** (both are the site's
one shared post card — the founder restated this on 2026-08-28, and the rail
is 304 rather than the frame's 280 because that card's stats row clips the
date below ~296), and **Share + Report in the engagement row** (519:99 draws
neither; they stay, because a desktop reader has no article header to reach
them from — that gap once left a laptop unable to report a comment at all).

Also kept against the frames: the comments **sort** control (963:2 draws none,
but it works and sorting a long thread is real), and the report dialog's own
turnaround line — 963:106 promises "within 24 hours", which nobody has
confirmed, so the dialog states `lib/review-sla.ts`'s real number instead.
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
| Publish Settings | `/write/[id]/publish` | `write/publish-flow.tsx` |
| Article Preview | `/write/[id]/preview` | renders the real `article/article-reading.tsx` |
| Series Library | `/series` | `app/(public)/series/page.tsx` |
| Series Detail | `/series/[id]/manage` | `app/(public)/series/[id]/manage/page.tsx` |
| Manage Articles | `/series/[id]/articles` | `series/manage-series-articles.tsx` |

### Desktop geometry (847:7)

| | frame | measured |
|---|---|---|
| 06.01 My Drafts | 948:2 | column **1000 at x=460**, cards 2 x 490, 20px gutter |
| 06.02 Write Editor | 269:1066 | canvas **1040**, sidebar **520**, 40px gutter, from 1440 up |
| 06.03 Article Preview | 948:394 | the reading page's own column, no related rail |
| 06.04 Series Library | 950:128 | column 1000, cards **490 x 230**, 2 across |
| 06.05 Series Detail | 950:170 | rows **680**, actions **260 at x=720** |

The editor's two-column split is gated on **`wide` (90rem / 1440px)**, a
named breakpoint added in `globals.css`. Two ordering traps behind that,
both found by byte offset in the built stylesheet rather than by reading
the class list: Tailwind emits `min-[...]` arbitrary min-width variants
*before* the named breakpoints, and it emits px-valued named breakpoints
before the rem-valued ones — so both `min-[1440px]:block` and a
`--breakpoint-wide: 1440px` lost to `md:grid` at 1440. 90rem sorts where
it belongs.

**`SCREEN_*` style constants live in `ui/screen-styles.ts`, not in
`ui/screen-shell.tsx`.** The shell is `"use client"`, and every export of a
client module becomes a client *reference* when a server component imports
it — `className={SCREEN_CARD}` in a server page rendered the text of a
thrown-error function as the class list. Anything a server component
imports for its class names must come from a module with no `"use client"`.

Deliberately not built from the frames, and why:

- **06.02's Visibility row is a link, not a second control.** The row shows
  the article's current visibility and opens the Publish Settings screen,
  which owns it. Two controls for one value is how they end up disagreeing.
- **06.02.01 / 06.02.02 (Publish Confirmation / Success) stay steps, not
  dialogs.** `publish-flow.tsx` is a `?step=` URL flow on purpose — every
  step is linkable and the validation list links back into the step that
  fixes each issue. Converting the last two into modals would break that
  for a shape change.
- **06.04.01 / 06.05.01 / 06.05.02 stay pages, not dialogs/drawers.** They
  are already the frames' own widths (560), and they are reachable by URL.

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
| 08.06 Members (writer) | `/monetization/members` | `memberships/members-list.tsx` |
| 08.07 Membership settings | (sheet on `/id/[code]`) | `profile/membership-settings-sheet.tsx` |
| 08.08–08.10 Member-only content | (states) | `article/members-only-badge.tsx`, `article/membership-paywall.tsx` |
| 08.11 Cancel confirmation | `/memberships/[code]/cancel` | `memberships/cancel-membership.tsx` |

08.02 Join, 08.03 Pay, 08.04 Welcome, 08.12 Payment method and 08.13
Billing history exist under `/memberships/[code]/{join,pay,welcome,
payment-method,billing}` (`components/memberships/`), built on the Paddle
provider seam in `server/payments/` — see the 2026-09-02 entry in
`AI_HANDOFF.md`.

Shared pieces: `memberships/membership-parts.tsx` (stat tile, status pill,
detail row, info note), `membership-row.tsx`, `membership-list.tsx` — used
by the reader's list AND the writer's, so one membership looks the same
from either side. Rules and sums: `lib/memberships.ts`. Access:
`server/membership-access.ts`.

## 09 — Monetization & Earnings

| Screen | Route | Component |
|---|---|---|
| 09.01 Monetization overview | `/monetization` | `monetization/monetization-intro.tsx` |
| 09.01.01 Gate — not verified | (state of any 09 route) | `monetization/non-publisher-gate.tsx` |
| 09.02 Rewards — eligible / join | `/monetization/rewards` | `monetization/bookween-rewards.tsx` |
| 09.02.01 Rewards — enrolled | (same route, `joined`) | `monetization/bookween-rewards.tsx` |
| 09.03 Earnings dashboard | `/monetization` | `monetization/earnings-dashboard.tsx` |
| 09.05 Withdrawal request | `/monetization/withdraw` | `monetization/withdrawal-request.tsx` |
| 09.06 Withdrawal submitted | `/monetization/withdraw/requested` | `monetization/withdrawal-requested.tsx` |

**`monetization/publisher-only.tsx` is the gate every 09 screen sits
behind** — it loads the earnings payload, holds the frame while it loads,
and shows a reader `NonPublisherGate` instead. Five components used to
carry their own copy of that preamble. Which of 09.01 / 09.03 a publisher
lands on is `monetization-router.tsx`, and nothing else.

Shared chrome: `monetization/mobile-monetization-shell.tsx`. Client data:
`monetization/use-earnings.ts` — the one fetch of `/api/monetization/*`.

Money rules: `lib/earnings.ts` and `lib/currency.ts`. **Both export a
`formatUsdCents` and they differ on purpose** — the ledger always shows two
decimals (`$10.00`), a membership price trims a whole dollar (`$10`). Pick
by what the number IS. The ledger is append-only (`server/earnings.ts`); a
correction is a compensating row, never an edit.

### 09 frames with no screen behind them

Not oversights — each is named here so its absence is not mistaken for one:

| Frame | Why there is no screen |
|---|---|
| 09.03.01 Earnings history / ledger (664:174) | The ledger renders as "Recent activity" inside 09.03. A dedicated history screen needs paging, which needs more rows than any account has. |
| 09.03.02 Adjustment detail (664:277) | An `earningsEntry` carries a description and an amount, nothing else to open. A detail screen would have to invent the rest. |
| 09.04 Payout account — no account (664:198) | `payoutAccount` and its API exist; the UI is a note and a radio list inside 09.05. A real setup screen's fields are dictated by the payout provider, and none is chosen. |
| 09.04.01 Payout account — connected (664:216) | Same. |
| 09.04.02 Remove payout account (772:4) | Same — nothing to remove yet. |

## 10 — Verification

| Screen | Route | Component |
|---|---|---|
| 10.01 Entry dialog | (sheet, from Write) | `verification/verify-author-sheet.tsx` |
| 10.02 Application | `/verify-author` | `verification/verify-author-application.tsx` |
| 10.03 Submitted | `/verify-author/submitted` | `verification/verify-author-submitted.tsx` |
| 10.04 Pending dialog | `/verify-author/pending` | `verification/verify-author-pending.tsx` |
| 10.05 Approved dialog | (state) | `verification/account-update-approved.tsx` |
| 10.06 Rejected dialog | (state) | `verification/account-update-rejected.tsx` |

Shared: `verification/verification-status-dialog.tsx` — **the one layout
10.03 / 10.04 / 10.05 / 10.06 all use.** Handle, status icon, title, muted
line, a full-bleed strip on the card tone, then a 48px accent pill and a
40px dismiss. Also `verification/verification-badges.tsx` + `category-badge.tsx` +
`writer-badge.tsx` (the badge family — **the only place a badge glyph is
drawn**, so a category cannot look different in two places).

Server: `server/verification-admin.ts`, `server/verification-storage.ts`
(a **separate private R2 bucket** — never the public media one), and
`server/verification-audit.ts`. Staff review lives in the dashboard
(`app/admin/verification`), which is a different product on its own host.

**`profile.verifiedCategory` is the field this whole section exists to
set.** It decides the Reader/Writer profile branch, who may publish, who
may earn, and who may offer memberships.

### The four status dialogs are one layout

10.03, 10.04, 10.05 and 10.06 used to carry TWO trees each — an
edge-to-edge mobile sheet and a separately written desktop card, eight
trees for four screens. They had already drifted: the desktop trees of
10.03 and 10.04 both ended on "Estimated review time: 3-5 business days"
while the mobile trees beside them did not, so the same screen promised a
deadline at one width and not the other. Merging them removed the line;
the founder then confirmed the number is real — his team answers inside
that window — so it is back on both, from **one** place:
`lib/review-sla.ts`. Never write the turnaround into a screen; import it,
so all six surfaces that state it (10.02, 10.03, 10.04, the report sheet,
the support form and My Reports) can never disagree.

**The rule the removal came from still stands**: no SLA, rate or count
gets stated unless the founder gives it. The report sheet's frame promises
"within 24 hours" — a stronger commitment nobody has confirmed — so that
screen states the confirmed turnaround instead of the frame's number.

## 11 — Settings & Support

| Screen | Route | Component |
|---|---|---|
| 11.01 Settings hub | `/settings` | `settings/settings-hub.tsx` |
| 11.02 Edit profile | `/settings/profile` | `settings/profile-settings-form.tsx` |
| 11.03 Change email | `/settings/account` | `settings/change-email-form.tsx` |
| 11.04 Verify new email code | (stage of 11.03) | `settings/change-email-form.tsx` |
| 11.05 Change password | `/settings/account` | `settings/account-settings-form.tsx` |
| 11.06 Language | `/onboarding/language` | `onboarding/language-form.tsx` |
| 11.07 Interests | `/onboarding/interests` | `onboarding/interests-form.tsx` |
| 11.08 Notifications | `/settings/notifications` | `settings/notification-settings-form.tsx` |
| 11.09 Blocked users | `/settings/blocked` | `settings/blocked-users-list.tsx` |
| 11.10 Data & Privacy | `/settings/data-privacy` | `app/(public)/settings/data-privacy/page.tsx` |
| 11.11 Delete account | (inside 11.10) | `settings/delete-account-form.tsx` |
| 11.12 Help & Support | `/help` | `help/support-page.tsx` |
| 11.13–11.14 Report a problem | `/help/report-problem` | `help/report-problem-page.tsx` |
| 11.15–11.16 Request a feature | `/help/request-feature` | `help/request-feature-page.tsx` |
| 11.17 About | `/about` | `help/about-bookween-page.tsx` |

**The email change is one step, and it is a CODE.** Password →
`POST /api/user/email-change` → a code to the new address →
`/verify` → done, plus a notice to the old address that asks for nothing.
Better-Auth's own `changeEmail` is deliberately **disabled** (see the note
in `server/auth.ts`): it is link-based, and a token that moves an account
does not belong in a URL. Rules live in `server/email-change.ts` (hashing)
and `0065_email_change_request.ts`.

**What can be muted is deliberately shorter than the notification type
union** — `lib/notification-prefs.ts`. Social types only; a verification
result, moderation outcome or earnings decision can never be switched off,
and `createNotification` is the single place the preference is applied.

**Pages the frames do not draw are kept on purpose** (founder's
instruction): Terms, Privacy Policy, Your Data & Controls, Security and the
eight `/policies/*` pages. In the hub they sit after the frame's real
controls — a rule you can read is not a control you can use.

There is **no deactivate**. 11.11 offers deletion only, and the screen says
so; a deactivated state is one nothing else in the app knows how to render.

## 12 — Shared components

Not screens. Three things every section renders, each with exactly one
definition so two surfaces cannot disagree about them.

| Component | Frame | Files |
|---|---|---|
| 12.01 Mobile navigation bar | 152:3 | `navigation/mobile-bottom-nav.tsx`, `navigation/navbar.tsx` |
| 12.02 Engagement bar | 246:2 | `article/engagement-bar.tsx`, `article/engagement-icons.tsx` |
| 12.03 Notification icons | 335:5 | `ui/notification-icons.tsx`, `notifications/notification-type-badge.tsx` |

`engagement-icons.tsx` is **the only place article action icons are
drawn**, and `ui/notification-icons.tsx` **the only place a notification
badge is**. Both rules exist because they were broken once: the report
flag lived inside a `md:hidden` branch, so a desktop reader could not
report a comment at all.

`notification-icons.tsx` defines more kinds than the app writes today
(payout, published, verified, tip, milestone). Deliberate — the type has
to be added to the server union first, and having the artwork ready is
what stops a new type getting a one-off icon in whichever screen needed
it.

## 13 — Loading & system states

| Screen | Route | Component |
|---|---|---|
| 13.01–13.03 Skeletons | route `loading.tsx` + home `Suspense` | `ui/mobile-page-skeleton.tsx` |
| 13.05 Account suspended | `/suspended` | `app/(public)/suspended/page.tsx` |

The skeletons' two bone shades and their shimmer highlights are four
constants at the top of `mobile-page-skeleton.tsx`. **Recolour there, not
per bone** — an inline `background` on top of the `.skeleton` class
silently replaces the animated gradient with a static fill, which is how
an earlier implementation shipped skeletons that never shimmered.

### 13.04 is a stopgap; 13.06 and 13.07 are not built

- **13.04 Content Not Found** — `app/not-found.tsx` is a plain stopgap
  (navbar, one line, link home), not the frame; 13.04 as drawn is still
  unbuilt.
- **13.06 Account Restricted** (665:27) and **13.07 Maintenance**
  (665:43) — both frames are 375x114, banner strips rather than pages, and
  neither has anything behind it: there is no "restricted" account state
  distinct from suspended, and no maintenance switch.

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
