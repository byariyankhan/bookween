# Design handoff log

Dated entries from design tools/agents (Figma agents, v0, other design assistants) describing UI/mockup work they've done, for the integration agent (Claude Code) to pick up and wire to real data. Read `docs/design/DESIGN_AGENT_RULES.md` for the rules every entry here should follow.

Newest entries at the bottom, same convention as `AI_HANDOFF.md`. Format: `## YYYY-MM-DD - <tool/agent name> - <short title>`, covering what was built, which fixture data it assumes, which fields are stand-ins for real data, new routes/files, new dependencies, and any open questions.

## 2026-08-21 - Codex - Mobile Login Form Only

Updated the shared auth layout so the decorative brand panel is hidden below the `lg` breakpoint for both login and signup. Mobile `/login` now shows only the login form; the equal two-column brand/form layout remains unchanged on desktop.

Fixture data: none. No stand-in fields, routes, or dependencies were added. Existing token classes and responsive conventions were reused.

Open question: none. Desktop keeps the existing brand panel and form split layout; this change only affects mobile visibility.

## 2026-08-21 - Codex - Auth Brand Logo Lockup

Updated the desktop auth brand panel so the Bookween line logo appears directly before the uppercase `BOOKWEEN` wordmark in one horizontal lockup. The previous standalone logo above the lowercase wordmark was removed.

Fixture data: none. No stand-in fields, routes, or dependencies were added. The existing token-colored inline SVG brand mark was reused instead of adding a Lottie runtime dependency; the provided JSON is a Lottie animation asset, but no renderer is currently installed in the project.

Open question: if the animated JSON must be used pixel-for-pixel, add and approve a Lottie renderer in a separate dependency decision. The current implementation preserves the existing line-icon language and avoids adding unnecessary package weight.

## 2026-08-21 - Codex - Specified Animated Navbar Logo

Implemented the supplied `Icon for pc.json` Lottie animation in the navbar before the existing `bookween` wordmark. The SVG renderer is constrained to `26x21px`, loops continuously, autoplays, and destroys cleanly on unmount.

The animation's stroke colors are transformed at runtime from the source dark value to the spec's warm-white RGB values. No fixture data, stand-in fields, or routes are involved.

New files/assets:
- `apps/web/src/components/navigation/animated-book-logo.tsx`
- `apps/web/public/bookween-logo.json`

New dependency: `lottie-web`, required by the supplied Lottie implementation specification.

The auth desktop brand panel remains unchanged; this implementation targets the navbar location specified in the brief.

## 2026-08-21 - Codex - Enlarged Animated Navbar Logo

Increased the navbar Lottie logo from `26x21px` to `36x30px` while preserving its proportions and loop behavior, so it has stronger visual weight beside the `bookween` wordmark.

## 2026-08-21 - Codex - Uppercase Navbar Wordmark

Increased the animated navbar logo to `44x36px` and changed the visible navbar wordmark to uppercase `BOOKWEEN`.

## 2026-08-21 - Codex - Navbar Brand Scale and Spacing

Reduced the logo-to-wordmark gap from `8px` to `4px`, increased the animated logo to `50x40px`, and increased the `BOOKWEEN` wordmark to `28px` for a stronger, tighter brand lockup.

## 2026-08-21 - Codex - Tighter Navbar Brand Gap

Reduced the navbar lockup gap to zero and applied a small negative right margin to the fixed logo wrapper so the visible animated mark sits closer to `BOOKWEEN` despite the animation canvas padding.

## 2026-08-21 - Codex - Complete Mobile Navbar and Bottom Tabs

Implemented the mobile navbar specification on the shared `Navbar`:
- Fixed 56px mobile top bar with `BOOKWEEN`, the mobile Lottie asset at `28x22px`, compact 32px profile trigger, and mobile writers-drawer toggle.
- Added fixed 84px mobile bottom tab bar with Home, Search, Write, Messages, and Notifications tabs. The center Write action uses the shared primary gradient treatment and has no label.
- Added mobile safe-area-like body spacing (`56px` top and `84px` bottom) only on pages containing the shared header.
- Desktop keeps the existing navbar controls, desktop Lottie asset, and desktop brand link behavior.

Fixture data: `src/lib/fixtures/sidebar-writers.ts` powers the mobile drawer. `isOnline` and `unreadPosts` are still frontend mock values; no follow/presence/unread backend was added.

New files/assets:
- `src/components/navigation/mobile-bottom-nav.tsx`
- `src/components/layout/mobile-writers-drawer.tsx`
- `public/bookween-logo-mobile.json`

Existing `lottie-web` dependency is reused. No new dependency was added.

Open questions / gaps: the bottom Messages and Notifications tabs use the specified `/messages` and `/notifications` destinations, but dedicated routes do not currently exist; the existing navbar popup systems remain separate. A future integration pass should connect these tabs to those systems or add the routes. The mobile drawer intentionally reuses the sidebar fixture rows until the following list becomes real data.

## 2026-08-21 - Codex - Restored PC Brand Lockup

Restored the previously approved desktop navbar branding: `50x40px` animated logo, uppercase `BOOKWEEN`, and zero CSS gap between the logo wrapper and wordmark. The mobile branch remains at `28x22px` with `BOOKWEEN` and its drawer toggle behavior.

## 2026-08-21 - Codex - Slightly Larger PC Brand Lockup

Increased the desktop animated logo to `56x44px` and the desktop `BOOKWEEN` wordmark to `30px`. Mobile sizing and behavior remain unchanged.

## 2026-08-21 - Codex - Desktop Brand Gap Compression

Applied a `-8px` visual compensation on the desktop Lottie wrapper so the `BOOKWEEN` wordmark sits closer to the animation without overlapping it. Mobile spacing remains unchanged.

## 2026-08-21 - Codex - Mobile Brand Scale and Gap Fix

Increased the mobile animated logo wrapper to `36x28px`, reduced the mobile logo-to-wordmark gap to zero, and applied a small `-4px` compensation for the animation canvas padding. The 56px mobile navbar remains fixed.

## 2026-08-21 - Codex - Larger Mobile Brand Lockup

Increased the mobile animated logo to `42x32px` and the mobile `BOOKWEEN` wordmark to `20px`; the zero gap and fixed 56px top bar remain unchanged.

## 2026-08-21 - Codex - Mobile Logo Profile-Weight Scale

Increased the mobile Lottie wrapper to `48x36px` so the visible book artwork has comparable visual weight to the 32px profile avatar on the right. The top bar remains 56px high.

## 2026-08-21 - Codex - Further Mobile Brand Scale

Increased the mobile animated logo wrapper to `56x40px` and the mobile `BOOKWEEN` wordmark to `22px`, while keeping the fixed 56px top bar and zero brand gap.

## 2026-08-21 - Codex - Maximum Mobile Brand Scale

Increased the mobile animated logo wrapper to `64x44px` and the mobile `BOOKWEEN` wordmark to `24px`. Desktop sizing remains unchanged.

## 2026-08-21 - Codex - Final Mobile Brand Scale

Increased the mobile animated logo wrapper to `80x48px` and the mobile `BOOKWEEN` wordmark to `26px`, keeping the 56px header and desktop layout unchanged.

## 2026-08-21 - Codex - Expanded Mobile Brand Header

Expanded the mobile header to `64px`, the mobile Lottie logo to `92x52px`, and the mobile `BOOKWEEN` wordmark to `28px`; mobile body top spacing was updated to match.

## 2026-08-21 - Codex - Mobile Visual Brand Gap Match

Increased the mobile logo wrapper compensation to `-32px` so the visible logo-to-wordmark spacing matches the tighter desktop lockup despite the mobile animation's internal canvas padding.

## 2026-08-21 - Codex - Mobile Logo Left Nudge

Moved only the mobile animated logo artwork `4px` left using a relative visual offset; the `BOOKWEEN` wordmark layout position remains unchanged.

## 2026-08-21 - Codex - Further Mobile Logo Left Nudge

Increased the mobile-only visual left offset from `4px` to `8px`; the wordmark position remains unchanged.

## 2026-08-21 - Codex - Mobile Brand Group Alignment

Moved the complete mobile logo/wordmark group `8px` left and lowered only the `BOOKWEEN` wordmark by `4px` for visual baseline alignment.

## 2026-08-21 - Codex - Mobile Bottom Nav Scroll Behavior

Updated `src/components/navigation/mobile-bottom-nav.tsx` so the mobile bottom tab bar hides with a 300ms slide-down when the user scrolls downward, reappears on upward scroll, and remains visible near the top of the page. Desktop behavior is unchanged.

No fixture data, routes, dependencies, backend, or API changes were added.

## 2026-08-21 - Codex - Bottom Nav Scroll Threshold Fix

Fixed the mobile bottom-nav scroll detection to accumulate small touch-scroll deltas. It now hides after 16px of downward movement, shows after 16px of upward movement, and stays visible near the top; the earlier single-event threshold could fail on normal mobile scrolling.

## 2026-08-21 - Codex - Smooth Bottom Nav Motion

Reduced rough hide/show behavior in `mobile-bottom-nav.tsx` by raising the cumulative intent threshold to `28px`, adding a `350ms` toggle cooldown, and using GPU-accelerated `400ms ease-out` transform motion. The bottom bar no longer reverses mid-transition from small touch-scroll jitter.

## 2026-08-21 - Codex - Mobile Messages List and Chat View

Added the mobile `/messages` chat list and `/messages/[conversationId]` full chat view based on the supplied specification. The list includes search, All/Unread/Groups filters, unread indicators, online avatars, new-chat surface, and the shared mobile bottom tabs. The conversation view includes a 60px header, message bubbles, timestamps, attachment affordance, send input, optimistic sends, and no bottom tab bar.

Real data: these views consume the existing `/api/messages`, `/api/messages/[conversationId]`, and read endpoints. No new API, WebSocket, database, authentication, or dependency changes were added. The new-chat search surface is currently an honest UI placeholder; the existing popup system retains the real writer search/composer flow.

New files:
- `src/components/messages/messages-page.tsx`
- `src/app/(public)/messages/page.tsx`
- `src/app/(public)/messages/[conversationId]/page.tsx`

Open gap: the Messages and Notifications bottom tabs point to `/messages` and `/notifications`; only `/messages` is implemented in this pass. Desktop popup messaging remains unchanged.

## 2026-08-21 - Codex - Profile Online Status Indicator

Updated the shared `src/components/ui/user-avatar.tsx` with an optional `isOnline` prop that renders the existing bottom-right green status dot with a canvas-colored ring. Updated the real profile route at `src/app/(public)/u/[code]/page.tsx` to use that avatar indicator and removed the separate online/last-seen text row.

The profile's online value still comes from the existing presence timestamp logic; no backend or presence changes were made. Message list rows already used an avatar dot and were left consistent with this pattern. Chat header status text remains part of the separate messages specification.

## 2026-08-21 - Codex - Updated Writer Profile Header

Updated only the real `/u/[code]` profile header:
- 100px avatar with a profile-sized 18px outer status ring and 12px green inner dot when online.
- 26px profile name with no username.
- Location pin with `Dhaka, Bangladesh` and timestamp-derived activity text: `Active now`, `Active Xm ago`, `Last seen ...`.
- Existing bio, stats, articles, and follow behavior remain unchanged.

The location is currently a frontend fallback because the real profile schema has no location field; no backend/API/database changes were made. Existing presence timestamps remain the source for activity status.

## 2026-08-21 - Codex - Other-User Profile: Message Button and Tabs

Redesigned the real `/id/[code]` profile route (what one user sees viewing another user's profile) to match the supplied desktop spec:
- Added a `Message` button next to `Follow`, aligned top-right with the name (`src/components/profile/message-button.tsx`). It calls the existing `POST /api/conversations` endpoint and navigates to `/messages/{conversationId}` on success; hidden when logged out or viewing your own profile, same guard pattern as `FollowButton`.
- Added `Articles` / `About` content tabs below the stats row (`src/components/profile/profile-tabs.tsx`), with the existing `FeedGrid` moved under the `Articles` tab and a new `About` tab showing bio, location, and a `Joined {Month Year}` line derived from the real `user.createdAt` column (added to the existing profile query).

No fixture data or stand-in fields were introduced — this route was already fully wired to the database, so the new tab content and message action both use real data/endpoints.

Deliberate deviation from the supplied spec: the `Bookmarks` tab was intentionally left out. Bookmarks are private per-user data (`/api/bookmarks` requires `session.user.id` ownership); showing another user's saved articles publicly would be a privacy leak, not a fixture gap. Flagging this instead of building it — worth a product decision if a "public reading list" feature is actually wanted later.

Location remains the same known gap as the previous entry (frontend fallback string, no location column yet).

## 2026-08-21 - Codex - Responsive Mobile Write Editor

Made `/write/[id]` responsive for mobile, matching the supplied mobile reference (status row with gear + Publish, inline cover image, fixed bottom formatting toolbar):
- `Navbar` gained an optional `hideMobileBottomNav` prop; the write page passes it so its own fixed toolbar replaces the standard 5-tab mobile bottom nav instead of stacking under it.
- `EditorToolbar` is now `fixed inset-x-0 bottom-0` (horizontally scrollable) on mobile, and unchanged as an inline block on `md:`+.
- Extracted `CoverImageField` (`components/write/cover-image-field.tsx`) and `KeywordsField` (`components/write/keywords-field.tsx`) out of `ArticleSettingsSidebar` so the same upload/keyword logic can be reused inline on mobile instead of duplicated.
- On mobile, the cover image field now renders inline in the content column (between category tags and the article body), matching the reference; `ArticleSettingsSidebar` (cover + keywords, desktop layout) is `hidden md:block`.
- Keywords have no inline mobile spot in the reference, so they're reachable via a new gear icon button in the status row, opening a bottom-sheet modal (mobile-only) with just the `KeywordsField`.
- Title/subtitle, status row, and page padding all got responsive sizing (`text-[28px] md:text-[36px]`, `px-4 sm:px-6 md:px-10`, etc.).

No fixture data, new routes, or dependencies — this reuses the existing `/api/upload/image`, `/api/articles/[id]/draft`, and `/api/articles/[id]/publish` endpoints already wired to this page.

Open note: the mobile toolbar keeps the full desktop button set (H1/H2/B/I/U/S/quote/rule/lists/code/image/link) in a horizontally scrollable row, rather than the shorter curated set shown in the reference image, to avoid removing functionality — flagging in case a trimmed mobile set is wanted instead.

## 2026-08-21 - Codex - Category/Keywords Chip Restyle

Restyled the Category tag row (inline, `article-editor.tsx`) and `KeywordsField` (`components/write/keywords-field.tsx`, used in both the desktop sidebar and mobile settings sheet) to match a supplied reference: uppercase `CATEGORY`/`KEYWORDS` section labels, full-pill chip shape, and a matching pill-shaped `+` add button. Keywords switched from an always-visible text input to the same click-to-add-chip pattern already used by Category, for a consistent interaction between the two.

No data model, route, or dependency changes — purely a visual restyle of existing state/handlers.

## 2026-08-21 - Codex - Category Is Now a Select Menu

Changed Category from a free-text multi-tag input to a real single-select dropdown (`components/write/category-field.tsx`): the writer picks one value from a fixed list (`Literature`, `Technology`, `Personal`, `Philosophy`, `Culture`, `Science`, `Business`, `Health`, `Travel`, `Politics`) and can no longer type an arbitrary category. Keywords is unchanged — still free text, typed by the writer via the existing click-`+`-to-add-chip flow.

The fixed option list is a frontend-only constant, not backed by a database table/enum — flagging this since the `post.categoryTags` column has no such constraint today; an integration pass may want to move this list server-side (e.g. a `category` enum/table) if it should be enforced or centrally editable. The existing `categoryTags: string[]` field/API shape was kept as-is for compatibility (now holds 0 or 1 entries instead of up to 5) to avoid touching `/api/articles/[id]/draft` or the `post` schema.

## 2026-08-21 - Codex - Keywords Now Inline on Mobile

Removed the gear-icon "Article Settings" bottom sheet from the mobile write editor — Keywords was only reachable through it and easy to miss. `KeywordsField` now renders directly inline on mobile (`md:hidden`), right after the Cover Image field, matching how Category and Cover Image are already always visible. Desktop is unchanged (`ArticleSettingsSidebar` still holds Cover Image + Keywords in the sticky sidebar).

## 2026-08-21 - Codex - Removed Subtitle Input

Removed the "Tell your story..." subtitle input from the write editor (`article-editor.tsx`), on both desktop and mobile — there's now just the Title field before Category.

Design work only touches `components/`, so the backend/schema side was deliberately left as-is here, but flagging clearly for the integration pass: **subtitle is no longer a writer-facing field and its backend plumbing should be removed too** if this is a permanent product decision, not just a UI hide. That means:
- `post.subtitle` column (`server/db/schema.ts`, added by `0007_post_editor_fields.ts`) — either drop it or stop treating it as writer input.
- `subtitle` handling in `POST/PUT /api/articles/[id]/draft` (`api/articles/[id]/draft/route.ts`).
- Every place that still reads/displays it: the article reading page (`app/(public)/article/[slug]/page.tsx`), `server/post-preview.ts` (`excerpt: row.excerpt ?? row.subtitle ?? ""`), and `server/search.ts` (same fallback).
- `InitialArticleState.subtitle`/`setSubtitle` still in `article-editor.tsx` — dead now that there's no UI for it, safe to delete once the backend side is decided.

Until that decision is made, any subtitle already saved on an existing post will keep showing up read-only wherever it's displayed — nothing is deleted, just no longer editable.

## 2026-08-21 - Codex - Continuous Mobile Logo Loop

Removed the 4-second pause between plays on the mobile navbar logo animation (`animated-book-logo.tsx`) — it now loops back-to-back with no gap (`loop: true` in lottie-web instead of a `complete` listener + `setTimeout`). Desktop's animation is unchanged and still pauses 4s between loops.

## 2026-08-21 - Codex - Profile Article Grid Cap at 3 Columns

`FeedGrid` gained an optional `maxColumns?: 3 | 4` prop (default `4`, same as before) — when `3`, it drops the `2xl:grid-cols-4` step so cards stay at 3-up instead of squeezing to 4 in a narrower container. `ProfileTabs`'s Articles tab now passes `maxColumns={3}`, since the profile page's 1120px-wide column was making cards look cramped/small next to the homepage's wider, unconstrained 4-up grid at large screens. Homepage still uses the default 4-column cap; card sizing itself (`PostCard`) is unchanged, this only affects column count.

## 2026-08-21 - Codex - Fixed Mobile Notifications (Dead Link)

Root cause of "notifications button doesn't work on mobile": `NotificationsSystem` (the bell icon + dropdown/panel) is only rendered inside `Navbar`'s `hidden md:flex` desktop section — it doesn't exist in the DOM on mobile at all. The mobile bottom nav's "Notifications" tab is a plain `<Link href="/notifications">`, but that route never existed, so tapping it was a dead link (this exact gap was already flagged as an open item in the 2026-08-21 "Mobile Messages List and Chat View" entry above).

Fix: added the real `/notifications` mobile page (`app/(public)/notifications/page.tsx` → `components/notifications/notifications-page.tsx`), following the same pattern already used for `/messages`. It reuses the existing `NotificationRow`, `notificationHref`, `notificationText`, and `orderedSections` building blocks (now exported from `notifications-system.tsx` instead of being module-private) so the list markup isn't duplicated — same tabs (All/Follows/Comments/Likes), section grouping, "Mark all read", and the existing `/api/notifications`, `/api/notifications/read-all`, `/api/notifications/[id]/read` endpoints. No fixture data, new dependencies, or backend changes. Desktop behavior (bell → popup) is unchanged.

## 2026-08-21 - Codex - Hid Related Articles Scrollbar

The article page's sticky "Related Articles" rail (`RelatedSidebar` in `article-reading-page.tsx`) is `overflow-y-auto`, which was showing the browser's native scrollbar (visible as a thick gray bar on the right edge). Added a `.no-scrollbar` utility to `globals.css` (`scrollbar-width: none` + `-ms-overflow-style: none` + `::-webkit-scrollbar { display: none }`) and applied it to that `<aside>` — the rail still scrolls, the scrollbar is just no longer drawn.

## 2026-08-21 - Codex - One Logo Everywhere

Removed the separate mobile logo animation — `AnimatedBookLogo` no longer takes an `isMobile` prop and always renders the single desktop logo/behavior (`bookween-logo.json`, single play + 4s pause between loops, `-mr-2 h-11 w-14` size). `Navbar`'s mobile writers-drawer toggle button now renders the exact same `<AnimatedBookLogo />` as the desktop brand link instead of the old `isMobile` variant.

`public/bookween-logo-mobile.json` is no longer imported anywhere but was left in place (not deleted) in case it's still wanted later — flagging in case it should be removed from `public/` entirely.

## 2026-08-21 - Codex - Google Analytics (Site-Wide)

Added `@next/third-parties`'s `<GoogleAnalytics gaId="G-Z0S52NYNBL" />` once in the root `layout.tsx`, so it covers every current and future page (including dynamically-generated user posts/profiles) without per-page wiring — Next.js's App Router renders every route through this same root layout. Uses Next.js's built-in optimized/deferred script loading (not render-blocking).

The measurement ID is hardcoded rather than a `NEXT_PUBLIC_GA_MEASUREMENT_ID` env var — deliberately, to avoid repeating the exact `NEXT_PUBLIC_SITE_URL` production bug already logged in `AI_HANDOFF.md` (2026-08-20): `NEXT_PUBLIC_*` vars are inlined at `next build` time, so a plain runtime `.env` entry silently does nothing unless the `Dockerfile`'s builder stage also receives it as a build `ARG`. GA measurement IDs aren't secret (visible in every page's source in any GA setup), so hardcoding avoids that whole class of deploy footgun. If this should move to an env var instead for easier rotation, the `Dockerfile` build-arg wiring needs to go with it.

## 2026-08-21 - Codex - Fixed Mobile Brand Vertical Alignment

The mobile writers-drawer toggle's `BOOKWEEN` wordmark had a leftover `relative top-1` nudge from when it sat next to the old, larger mobile-only logo (removed earlier today). Now that both mobile and desktop use the same `AnimatedBookLogo`, that offset just pushed the text out of alignment with the logo — removed it so the wordmark sits level with the logo, matching desktop.

## 2026-08-22 - Codex - Site-Wide Custom Scrollbar

Confirmed there was no existing custom scrollbar design anywhere (`globals.css` only had the `.no-scrollbar` hide-utility for one component, `docs/design/` has no spec for it) — what was showing was every browser's plain default scrollbar on the main page.

Added a theme-matched thin scrollbar globally in `globals.css`: dark `canvas`-colored track, `accent`-colored pill-shaped thumb (`accent-hover` on hover), 8px wide — both the standard (`scrollbar-width`/`scrollbar-color`, Firefox) and `::-webkit-scrollbar-*` (Chrome/Safari/Edge) properties. Applies everywhere except elements already opted into `.no-scrollbar` (e.g. the Related Articles rail), which still hides its scrollbar entirely as before.

## 2026-08-22 - Codex - Explicit Themed Scrollbar on Category Dropdown

The write editor's Category select menu (`category-field.tsx`) list still showed a native scrollbar in a screenshot after the site-wide scrollbar theming above — that `<ul overflow-y-auto>` was already covered by the universal `*`/`*::-webkit-scrollbar-*` rule in `globals.css`, so this was very likely a stale dev-server/browser-cache render rather than a real gap. Added an explicit inline `style={{ scrollbarWidth: "thin", scrollbarColor: "..." }}` directly on that `<ul>` as a belt-and-suspenders fix (inline style always wins the cascade, so no ambiguity), on top of the existing global rule. If any other page still shows a native scrollbar after this, it's a caching issue — hard refresh / restart the dev server rather than a missing style.

## 2026-08-22 - Codex - Reverted Inline Scrollbar Override

Removed the inline `style={{ scrollbarWidth, scrollbarColor }}` added to the Category dropdown's `<ul>` in the previous entry — per feedback, a per-component inline override defeats the point of a centralized scrollbar design (a future scrollbar color/width change would need to be repeated per-element instead of edited once). The single site-wide rule in `globals.css` (`*` / `*::-webkit-scrollbar-*`) is the one place scrollbar styling should live; every scrollable element, including this dropdown, already inherits it with no per-component code needed.

## 2026-08-27 - Claude - 01 — Authentication built; one asset still needed from the designer

Built the whole "01 — Authentication" section from node 641:2 — log in,
sign up, verify email, the five password-reset screens, and the two
code-expired states — on one shared shell (`components/auth/auth-shell.tsx`)
with shared field/button/OTP primitives beside it. The new palette went in
as the global colour system, per the founder.

**The background decoration: settled, no export needed.**

The frames carry a decorative background — two faint book outlines in
opposite corners, **node 237:73** — which could not be exported (figma.com
is unreachable from the environment this was built in). The founder's call
was to use **the navbar's animated book logo** instead, which is better
than the export would have been: it is the actual brand mark, it already
exists in the repo, and it is the same drawing.

It lives in `AuthShell` — two instances behind the column at 3.5-6%
opacity, one at full strength in the lockup — so it reaches all ten screens
from one place. Node 237:73 does not need exporting.

One consequence worth knowing: the logo component's size handling was
fixed at the same time (a caller's size never used to win against the
component's own default), so **the mobile navbar logo is smaller now** —
32x40, the size its code always asked for, instead of the 44x56 it was
actually rendering.

**Two things to know when the next section is drawn:**

- Colour tokens in `globals.css` are now marked `FIGMA` or `derived`. Only
  auth has been redrawn, so most of the ramp is the old lightness step with
  the hue removed. When a section gets its retheme, hand over the real
  values for the surfaces it uses and the derived ones get replaced —
  please don't let a screen introduce a one-off hex instead.
- The frames express secondary text as white at 68% / 50% opacity. Those
  are flattened into `--color-text-secondary` and `--color-text-muted`.
  Alpha over an unknown parent surface is not the same colour twice, so new
  screens should name the token rather than a new opacity.
