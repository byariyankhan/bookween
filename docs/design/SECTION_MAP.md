# Screen → code

Which files a screen lives in. Written because "where do I change the writer
profile?" had no answer other than reading nineteen filenames and guessing.

Keep it current when a screen moves. **A map that is wrong once is worse than
no map, because it is believed.**

Routes are `apps/web/src/app/(public)/…`, components `apps/web/src/components/…`,
server logic `apps/web/src/server/…`. The dashboard (`app/admin`,
`components/admin`) is a separate product on its own host and is not mapped here.

Trimmed 2026-09-07: the per-screen Figma frame numbers, column measurements
and the design-decision narrative behind each one were removed. They recorded
how the screens came to look the way they do, which the code now states, and
`git log` keeps. What is left is the map.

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

## 02 — Onboarding
| Screen | Route | Component |
|---|---|---|
| 02.01 Interests | `/onboarding/interests` | `onboarding/interests-form.tsx` |
| 02.02 Language | `/onboarding/language` | `onboarding/language-form.tsx` |
| 02.03 Location | `/onboarding/location` | `onboarding/location-form.tsx` |

Shared: `onboarding/onboarding-shell.tsx` (sizes its column per step),
`location/location-picker.tsx` (also used by Settings and the profile's
tap-to-edit sheet), `ui/searchable-select.tsx`.

## 03 — Home & Discovery
| Screen | Route | Component |
|---|---|---|
| 03.01 Home feed | `/` | `feed/home-feed-grid.tsx` |
| 03.02 Search | `/search` | `search/search-results-page.tsx` (03.03 on the desktop page) |
| 03.03 Following feed | `/following` | `app/(public)/following/page.tsx` + `feed/followed-writers-strip.tsx` + `feed/feed-grid.tsx` (03.02 on the desktop page) |
| 03.04 Series | `/series/[id]` | `feed/feed-grid.tsx` |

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
| Screen | Route | Component |
|---|---|---|
| 04.06.01 Friends list | `/friends` | `relationships/friends-page.tsx` |
| 04.06.02 Unfriend | (sheet) | `relationships/unfriend-sheet.tsx` |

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

## 07 — Messaging
| Screen | Route | Component |
|---|---|---|
| 07.01 Messages list | `/messages` | `messages/messages-page.tsx` |
| 07.02 Chat | `/messages/[conversationId]` | `messages/messages-page.tsx` |
| 07.03 Message request | (state of 07.02) | `messages/message-request-panel.tsx` |
| 07.04 Conversation actions | (sheet) | `messages/conversation-actions-sheet.tsx` |

## 08 — Memberships
| Screen | Route | Component |
|---|---|---|
| 08.01 My memberships | `/memberships` | `app/(public)/memberships/page.tsx` |
| 08.05 Manage membership | `/memberships/[code]` | `app/(public)/memberships/[code]/page.tsx` |
| 08.06 Members (writer) | `/monetization/members` | `memberships/members-list.tsx` |
| 08.07 Membership settings | (sheet on `/id/[code]`) | `profile/membership-settings-sheet.tsx` |
| 08.08–08.10 Member-only content | (states) | `article/members-only-badge.tsx`, `article/membership-paywall.tsx` |
| 08.11 Cancel confirmation | `/memberships/[code]/cancel` | `memberships/cancel-membership.tsx` |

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

## 12 — Shared components

Not screens. Three things every section renders, each with exactly one
definition so two surfaces cannot disagree.

| Component | Files |
|---|---|
| Mobile navigation bar | `navigation/mobile-bottom-nav.tsx`, `navigation/navbar.tsx` |
| Engagement bar | `article/engagement-bar.tsx`, `article/engagement-icons.tsx` |
| Notification icons | `ui/notification-icons.tsx`, `notifications/notification-type-badge.tsx` |

`engagement-icons.tsx` is **the only place article action icons are drawn**,
and `ui/notification-icons.tsx` **the only place a notification badge is**.
Both rules exist because they were broken once: the report flag lived inside
a `md:hidden` branch, so a desktop reader could not report a comment at all.

`notification-icons.tsx` defines more kinds than the app writes today
(payout, published, verified, tip, milestone). Deliberate — the type has to
be added to the server union first, and having the artwork ready is what
stops a new type getting a one-off icon in whichever screen needed it.

## 13 — Loading & system states
| Screen | Route | Component |
|---|---|---|
| 13.01–13.03 Skeletons | route `loading.tsx` + home `Suspense` | `ui/mobile-page-skeleton.tsx` |
| 13.05 Account suspended | `/suspended` | `app/(public)/suspended/page.tsx` |

The skeletons' two bone shades and their shimmer highlights are four
constants at the top of `mobile-page-skeleton.tsx`. **Recolour there, not per
bone** — an inline `background` on top of the `.skeleton` class silently
replaces the animated gradient with a static fill, which is how an earlier
implementation shipped skeletons that never shimmered.

`app/not-found.tsx` is a plain stopgap (navbar, one line, link home). There
is no "restricted" account state distinct from suspended, and no maintenance
switch.

## Support, legal, chrome

`/help`, `/help/report-problem`, `/help/request-feature`, `/about` →
`components/help/`. Policies → `components/legal/` + `lib/policy-content.ts`.
Navigation → `components/navigation/`. Page chrome →
`layout/mobile-page-header.tsx` (used by help, drafts and reports — it is not
a help component). The repeated header/card/button chrome is
`ui/screen-shell.tsx` (`ScreenShell` + the `SCREEN_*` class constants).

## The rule this map exists to protect

**There are no split mobile/desktop trees left.** Profiles, bookmarks, the
following feed, the support pages and the article page each used to ship two
trees with one hidden by CSS — every reader downloaded both, and every edit
had to be made twice. They are one responsive component each now, per
`docs/design/RESPONSIVE_RULES.md`. A new screen that needs a different layout
on phones does it with breakpoint classes in one file, never a second
`mobile-` component.
