# Bookween for Android

Kotlin and Compose, in the same repository as the web app because the two
things worth versioning together — the API contract and the design tokens —
are shared. Nothing here is a pnpm workspace package; there is no
`package.json`, so `apps/*` in `pnpm-workspace.yaml` passes it by, and
`deploy.yml` ignores `apps/android/**` so a Kotlin commit never recreates the
production container.

## The design rule (founder, 2026-09-09, REPLACING the earlier one)

**Whatever feature, button, option or section the current mobile web version
has, wherever it has it and however it looks — the app has exactly that.**

No redesign. No reinterpretation. No Material-style replacement. Where a
native platform genuinely requires something different, change the MECHANICS
underneath; never the visual, the layout, or where a feature sits.

This replaces the rule that stood here until 2026-09-09, which said the app
was "NOT to be pixel-identical" to mobile web and licensed adapting sizing,
spacing, navigation and "icon treatment" to the platform. That licence is
withdrawn. It is worth recording why, because it is what the first version of
almost every screen got wrong: given permission to adapt, screens were built
from the API's shape and a plausible design invented around it, instead of
from the web component that already renders that data. What that produced,
found by the founder on a real phone, in one sitting:

- the article byline's Follow button as a large filled pill at the far right,
  where the site puts a small outlined one immediately after the name
- the verification badge drawn as a plain green dot in comments and as an
  outlined text chip on a profile — and drawn nowhere else at all, though
  every payload carried `badgeSlug`
- a feed card whose stats row was three bare numbers, the site's eye, thumb,
  speech-bubble and calendar icons simply absent
- Save missing from the article header, which the site puts there
- no Related Articles anywhere, though `suggested` was in the response
- a search screen with no magnifier, no clear button, neither filter pill, a
  one-line empty state instead of the icon-and-heading block, writer results
  parsed and discarded, and a "Browse by category" section that exists
  nowhere on the site
- a send button that was the character `→`
- no app icon at all

**So: read the web component before writing the screen.** `docs/design/
SECTION_MAP.md` says which file a screen lives in. When something on a phone
cannot work the way it does in a browser — a hover explainer, a sticky
element, a keyboard inset — keep the content and the placement and change
only the mechanism, and say in a comment which web file it came from and what
had to change.

Material 3 is still the toolkit, and touch targets, insets, gestures and
ripple are still native mechanics. That is the whole of the licence: nothing
about what a screen contains or where it sits.

- https://developer.android.com/develop/ui/compose/designsystems/material3
- https://developer.android.com/develop/ui/compose/system/material-insets

### What "mechanics" covers, and what it does not

The rule leaves exactly one door open, and this is how wide. A native mechanic
is something a finger, a window or the OS does — never something a reader
sees. Three exist, and adding a fourth is the founder's call, not a judgement
made while writing a screen:

| Where | Web | Android | Why it is a mechanic |
| --- | --- | --- | --- |
| Touch targets | 32px drawn, grown to a 44x44 hit area on phones by `globals.css` | the drawn control stays the web's size; the TARGET around it is 48dp | What is drawn is unchanged. The web already grows the hit area past the drawn size for the same reason; Android's minimum is 48. |
| Article scrolling | the page scrolls | `verticalScroll` with the system bars as content padding | There is no web equivalent of a window inset. The content and its spacing are the site's. |
| Window insets | n/a | `Scaffold` provides them; components take `PaddingValues` | Same: a component that decides its own insets cannot sit inside a Scaffold that already accounted for them. |

Everything else is identity and is the web's: spacing, sizes, radii, colour,
type, what a screen contains, where each thing sits, what every control says.
`packages/design-tokens` is authoritative, and a measurement that is not in it
comes from reading the web component — not from a Material spec and not from
judgement.

This replaces a table that stood here until 2026-09-09 and a "divergence list"
beside it. That table sent "chrome spacing — nav, sheets, dialogs, lists" to
"Platform. Material 3." and said `design-tokens` "can no longer be the single
source of truth for LAYOUT". Under it, a screen could be re-spaced, re-sized
and re-arranged and still be in the right; that is how the app came to have a
Follow button in the wrong place, a badge drawn as a bare dot, a stats row
with no icons and a send button that was the character `→`.

### What opens on the site, and why each one does

The rule is that every feature, button and option is where the mobile web
puts it. The account menu's twelve rows and the profile's shelves are all
SCREENS in the app; four controls hand the tap to the browser, and each is
a screen this app has not ported rather than a row that leads nowhere.

| Control | Opens | Why not native |
| --- | --- | --- |
| A series card, on the profile or the shelf | `/series/{id}/manage` | Renaming, reordering, adding articles and deleting are four screens (06.15-06.18) this app has not ported. Listing them is the shelf's job and that IS native. |
| "Create a series" | `/series` | Same four screens. |
| The add tile on Books/Portfolio/Services | `/id/{code}?tab=services` | Adding an item uploads a cover under that item's own storage key, which needs the add sheet's own flow. |
| Withdraw funds, and "See members" | `/monetization/withdraw`, `/monetization/members` | Withdrawing is a payout account, an amount and a confirmation — three screens, and no payout provider is connected to any of them. |
| "Join $X/mo" and "Manage" on a visitor's membership card | `/memberships/{code}` | Checkout is Paddle's, and the site states the offer — price, what it buys, cancel terms — before any card field appears. |

Everything else in the account menu is a screen in the app: your profile,
Saved Articles, Friends, My Memberships, My Drafts, My Series, Earnings,
Settings, Help & Support, Request a Feature, Report a Problem, About
Bookween, and Log out.

Three of those screens needed an endpoint that did not exist, because
`/bookmarks`, `/memberships` and `/series` are server components reading
Postgres directly: `GET /api/v1/me/bookmarks`, `GET /api/v1/me/memberships`
and `GET /api/v1/me/series` were added for them. Earnings needed none —
`GET /api/monetization/summary` already answered the whole dashboard, and a
balance is a SUM over the ledger that exactly one place computes.

### Settings

`settings-hub.tsx` is the source of truth, and every one of its seventeen
mobile rows is a screen here: Edit Profile, Email Address and Password
(one Account screen, as on the site), Language and Interests (the
onboarding steps themselves, which is where the site's rows go too),
Notifications, Blocked Users, Data & Privacy, and the ten written
policies. Two more endpoints were added for them — `GET /api/v1/me/blocks`
(the site listed blocked users straight out of a server component) and
`GET /api/v1/policies/{key}`, which serves the twelve documents from the
same `policy-content.ts` the site renders, so the app cannot state a
policy the site does not.

Three differences from the web, all deliberate:

| Here | On the site | Why |
| --- | --- | --- |
| Location is a row inside Edit Profile that opens the picker screen | Two selects inside the profile form | The picker — search field, bottom sheet, diacritic folding — already exists as onboarding's third step. One tap, or a second copy of it. |
| "Your devices" sits in Data & Privacy | Nowhere | The site has no device screen yet. It is a data control, so it lives with the data controls rather than being invented into a hub row the site does not draw. |
| A `[label](/path)` link inside a policy reads as its label | It is a link | Flattened rather than left as markdown: a reader must never see the brackets. Making it tappable needs an annotated string per paragraph, and the Related policies strip already reaches every document. |

The hub carries no "Sign out" and no "Support" group, and that matches the
site: log out lives in the account menu, and the site's Support group is
`desktopOnly` because on mobile those three rows are in the menu too.

The writer's OWN membership price is a sheet in the app too, saved through
the same `PATCH /api/user/profile` the rest of the profile writes with. It
used to open Settings, which does not carry the price at all.

## Layout

```
apps/android/
├── core/model/       plain JVM — Tiptap, the script split, the API's shapes
├── core/network/     plain JVM — HTTP, tested against a real local socket
├── core/database/    Room — the feed and read articles, kept for offline
├── core/design/      the fonts and the generated design tokens
├── feature/reader/   an article: its screen, its text, its images
├── feature/feed/     the home feed
├── core/session/     the session, sealed by the Keystore
├── feature/discover/ search, and one category or topic
├── feature/auth/     sign up, log in, the code, the password reset
├── feature/onboarding/ interests, languages, where you are
└── app/              the Android application module
```

**Feature modules, not layer modules.** `feature/reader` will hold its own
screens, view models and use cases rather than being spread across a `ui/` and
a `domain/`. It keeps Compose build times sane and maps one-to-one onto the
SwiftUI structure in Phase 4. Modules appear in `settings.gradle.kts` as they
gain real content — an empty module is not scaffolding, it is a build-time cost
with nothing in it.

`core/model` is deliberately a **plain JVM module**, not an Android library.
Its tests run on any JDK in seconds with no SDK, no emulator and no device,
which is why the parser — the piece that decides whether reading an article
feels native — lives there. The moment it imports `android.*` that stops being
true.

## The mark draws itself

`animated-book-logo.tsx` has played a page-turn in the site's navbar, on the
auth screens and behind onboarding since they were built; the app drew the
finished book on every one of those surfaces. It animates now, from the same
`bookween-logo.json` lottie-web reads — the generator emits
`BookweenLogoArt.kt` beside the two vector drawables, and refuses to emit
anything it cannot express, so the day the logo gains a feature this cannot
draw the build says so rather than the phone quietly showing something else.

Numbers rather than a Lottie runtime, and the numbers say why: the whole
animation is six copies of one four-vertex shape interpolated through three
keyframes, and it cost **16 KB** of APK. A player that can read every Lottie
feature is about a megabyte, on phones bought for their data plan.

The rhythm is the site's: one pass, four seconds of the finished book, then
again. The phone's own "remove animations" setting
(`ANIMATOR_DURATION_SCALE == 0`) draws the finished book and starts nothing,
which is what `prefers-reduced-motion` does on the web.

`OpeningScreen` is the one screen here with no counterpart on the site — a web
page has no launch — so it is built from pieces that do have one: the navbar's
animation, the launcher icon's green, the auth screens' wordmark. It holds for
one pass of the mark AND until the session answers, whichever is longer, with
the session wait capped at five seconds: a request that hangs must not be able
to keep a reader on a splash.

## The launcher icon, and the mask that cuts it

An adaptive icon is 108 wide and the launcher keeps as little as a **66-wide
circle** of it: the outer 18 on each side is bleed, and a round mask takes the
corners of the 72 square inside that. The mark was generated 60 wide, which
put its furthest painted pixel 37.85 from the centre — past the 36 of the mask
itself — so on a round-icon launcher the book's outer edges were cut off flat.

It is 48 now, which is the size the mark has on the brand asset: in
`asset/Logo.png` the book spans 66.5% of the tile, and 66.5% of the 72 a mask
is guaranteed to show is 47.9. `LauncherIconTest` renders the drawable and
measures PAINTED PIXELS — nothing may reach past 33 from the centre, the mark
must be centred within half a unit, and it must stay near the asset's own
proportion.

Painted pixels rather than path data, because that distinction is half the
bug: the top of the book is a curve that never reaches its own control points,
so the generator's bounds were 7 units taller than the drawing and left the
mark sitting 0.6 below the centre of its own icon. `MARK` in
`scripts/lottie-to-vector.py` carries the measured bounds now.

## Waiting looks like the thing that is coming

No spinners. `Bone` in `:core:design` is the site's `.skeleton-bone` — a
200%-wide gradient of base → sheen → base swept over 1500ms, ease-in-out,
forever — and every surface that waits draws its own shape out of them.

The three the site and Figma both have are ported frame for frame: the home
feed (14.01, 341:12), the article (14.02, 341:69) and a profile (14.03,
341:105), from `mobile-page-skeleton.tsx` rather than from the frames —
the web's own comments record where the frames had drifted from the real
components, and the corrections are what a reader actually sees.

Every other waiting surface got one too, and most of them because they were
saying something UNTRUE while they waited rather than because they spun: a
hub and Saved Articles both claimed "nothing here yet" during the fetch, the
chats list claimed "No conversations yet.", Friends said "No friends yet",
Notifications said "Nothing yet.", My Memberships drew ACTIVE 0 and MONTHLY
TOTAL $0 over "you aren't supporting any writers", My Series said "No series
yet", Blocked Users said "You haven't blocked anyone", and a profile drew
nothing at all. Earnings was the worst of them: the screen is seeded with a
VERIFIED publisher holding zero, so a writer with money in the ledger was
shown a balance of $0 — the one number they came for — until the summary
answered. Search shows the shape of the tab it is searching.

That is the standing rule about never fabricating data, in the place it is
easiest to break by accident: an empty state is an ANSWER, and a screen that
has not asked yet does not have one.

A skeleton has to be built from the real component's own measurements or the
page jumps when the data lands — `FeedCardMetrics` exists for exactly that,
and PostCard and its skeleton both read it. The site learned this the hard
way: its skeleton copied the card's numbers, drifted 30px, and every card
jumped on arrival.

Two mechanics worth keeping:

- The shimmer is one `rememberInfiniteTransition` per screen, read inside
  `drawBehind`. Reading it there keeps the frames in the DRAW phase —
  nothing recomposes sixty times a second.
- **`waitForIdle()` does NOT hang on an infinite animation** — Compose's test
  framework parks `rememberInfiniteTransition` and lets the test go idle, so
  the animation simply never moves. (I asserted the opposite here first; it is
  wrong, and it matters: it would have argued against animating anything in
  the app's chrome.) `captureToImage()` DOES time out on these screens. To see
  a frame that has actually moved, drive `mainClock` by hand
  (`autoAdvance = false`, then `advanceTimeBy`) and take the picture with
  `decorView.draw(Canvas(bitmap))`.

## Offline is the feature, not an optimisation

The audience reads on Bangladeshi mobile data, so every read goes through the
cache and the ORDER is the product decision: ask the network first, and when it
cannot answer, serve what is stored rather than an error. A reader on a train
gets their feed; an article read once stays readable with no connection at all.

Four rules the tests hold:

- **The server's order is kept.** The feed is a personal ranking computed
  server-side; re-sorting locally by date would quietly replace it with a
  reverse-chronological list.
- **An empty answer never wipes a good cache.** A server returning nothing for
  a moment must not cost a reader the last feed they could have seen.
- **A 401 or 403 is never answered from cache.** That is the server saying this
  reader may not have it now, and serving the stored copy would show a member's
  article to an account that lost access. Offline and 5xx are cached; the
  authentication states are not.
- **The body is stored as the server's own JSON**, not as parsed blocks — the
  parser is what gains node types, and a cache of parsed blocks would need
  migrating every time it did.

The article cache is trimmed to 20; the feed cache holds page one only, since
page two exists because someone is already scrolling.

`BookweenCache` is the only thing outside this module: Room stays inside it,
the same way OkHttp stays inside `HttpArticleSource`. Both leaked once — as
"Cannot access 'androidx.room.RoomDatabase' which is a supertype" and "Cannot
access class 'okhttp3.OkHttpClient'" — and both times the fix was to stop
exposing the library rather than to export it.

## Navigation

Navigation Compose, and the graph is `app/BookweenApp.kt`. It replaced one piece
of state in `MainActivity` at exactly the moment this file predicted: deep links
arrived, an intent from outside has to open a destination directly and leave a
sensible stack behind it, and reconstructing that by hand is where hand-rolled
navigation stops being cheaper.

Routes mirror the site's own paths, so a deep link is the same string with a
host in front of it — one shape to keep right instead of two that must agree.

**The mobile web's information architecture is the source of truth, and it is
not negotiable.** The destinations are the site's destinations, at the site's
paths, with the site's names in the site's order: Home, Search, Write,
Messages, Following on the bar, and the mark, the bell and the reader's avatar
in the header — `components/navigation/mobile-bottom-nav.tsx` and the mobile
half of `components/navigation/navbar.tsx`. Material adapts MECHANICS only:
touch targets, window insets, gestures, ripple. Not what the destinations are.

This is written this firmly because the first version of this file got it
wrong. It shipped a three-tab bar — Home, Search and a "Browse" of its own
invention — dropping Write, Messages and Following, and left the header off
the feed entirely. There is no `/browse` on bookween.com, and there is no
list-of-all-categories page either; `/category/[slug]` and `/topic/[slug]` are
detail pages reached from links, and that is how they are reached here.
`BottomBarTest` now asserts the five labels and the five routes as a list, so
a tab added, removed, renamed or reordered fails a test rather than shipping.

Write, Messages, Following, Notifications and the profile are destinations
with placeholder screens that say so in plain words. The alternative — leaving
the tab out until its screen exists — is what produced the bug above: the
product has those sections whether or not this build does.

Material's own `NavigationBar` is not used. Its selected-tab pill, its heights
and its label behaviour are Material's visual language, and the site marks an
active tab with weight and colour alone. What is taken from the platform is
the part that is mechanical: 48dp+ targets, the real navigation-bar inset
instead of the site's fixed `h-5`, and the ripple.

**The bar hides on the way down and comes back on the way up**, with the
site's own numbers rather than a feel invented here: 28 units of movement in
one direction before it moves at all, a direction change forgetting what came
before it, 350ms between toggles, and always shown at the top of a list. It is
`ChromeVisibility` in `BookweenChrome.kt`, fed by ONE nested-scroll connection
on the NavHost, so no screen has to know the bar exists. It translates rather
than leaving the layout, because the site's bar is `fixed` and the page under
it never reflows.

**The bar is NOT the Scaffold's `bottomBar` slot**, and that is the point: a
slot reserves its height in the layout, so a bar that slides away uncovers a
band of empty canvas — 94dp of it — instead of more of the article. The site's
bar is `fixed` and its pages run the full height underneath it, carrying their
own `pb` so the last card can still be read. So the five tab screens take a
`bottomInset` and spend it as CONTENT padding inside their own list, and the
bar is drawn over them.

Three things that cost time here and are worth keeping:

- a cooldown measured from `0` swallows the first hide, since the clock counts
  from boot rather than from the screen appearing;
- `performTouchInput { swipeUp() }` does not scroll a list under Robolectric at
  all — a manual `down`/`moveTo`/`up` does, and a test written on the former
  passes while proving nothing;
- `enableEdgeToEdge()` with no arguments follows the PHONE's light/dark
  setting, so a phone in light mode draws the status bar's clock and battery
  DARK — invisible on this app's chrome, and indistinguishable from a strip of
  wasted padding. Both bars are declared `SystemBarStyle.dark` explicitly, and
  `SystemBarsTest` fails if that is ever simplified away.

The icons are the site's own paths, converted to vector drawables, not the
nearest thing in `material-icons` — and that is also the cheaper answer, since
`material-icons-extended` costs 6.4 MB. The logo is the same artwork too:
`scripts/lottie-to-vector.py` converts the eight stroked paths of
`public/bookween-logo.json` from Lottie's bezier format to Android path data,
so the mark is generated from the web's file rather than redrawn by hand.

`DeepLinkTest` asserts what each URL makes the app **ask the server for**, not
only which route it stopped on — the broken graph stops on the right route and
still fetches the wrong thing, so the route alone proves nothing.

That test opens links through `handleDeepLink`, not `navigate(uri)`, and the
difference is load-bearing. `navigate` pushes onto the stack the app already
has, leaving the feed underneath, so backing out works whatever the route does.
A real App Links intent arrives cold: `handleDeepLink` clears the stack and
rebuilds it from the destination's parents, and this graph is flat, so the
destination ends up **alone**. `popBackStack()` then returns false and the
fallback to the feed is the only thing between a reader and a screen they
cannot leave. Written the first way, the test passed against code with the
fallback deleted.

The App Links filter in the manifest is `autoVerify="true"`, which makes Android
fetch `/.well-known/assetlinks.json`. That route is live and answers 404 until
`ANDROID_PACKAGE_NAME` and `ANDROID_SHA256_FINGERPRINTS` are set, so
verification fails today and these links open the browser — the intended order:
nothing is invented before the app is signed.

## Reaching the real API

`:core:network` is plain JVM — HTTP needs nothing from Android — so its tests
run in milliseconds against a real local socket (MockWebServer), not a mocked
client. That matters: the bugs at this layer are things like a Bengali slug
never being percent-encoded, and a mock would accept that happily.

**`@GraphicsMode(NATIVE)` is required for any screen whose layout is
asserted**, not only for text metrics: without it nothing is measured, every
label comes back a handful of pixels wide, and a form that overflows its
screen looks identical to one that fits — so `assertIsDisplayed` stops meaning
anything. The auth and onboarding suites use it and scroll to a node before
asserting it is shown.

Two tests go beyond a local socket, and both are opt-in:

```
./gradlew :core:network:test -Dbookween.live=1 --tests '*LiveApiTest*'
```

It reads one published article, unauthenticated, and writes nothing. Without
the flag it prints `LIVE-SKIPPED` rather than passing quietly — the first
version returned in silence, which made a run that never left the machine look
identical to one that reached the internet.

And one drives the client itself against a real Better-Auth on the throwaway
stack — the only check that proves the requests this client BUILDS are ones
the server accepts, rather than that it handles shapes correctly:

```
./gradlew :core:network:test \
  -Dbookween.stack=http://127.0.0.1:3113 --tests '*LiveAuthTest*'
```

It signs an account up, verifies it, onboards it and signs it out, reading the
code straight from the throwaway database because the real one arrives by
email. That is also why it can never point at production.

Note `-D` reaches the Gradle JVM, not the forked test worker; the root build
file forwards both flags explicitly.

## Size is a feature here

The audience reads on Bangladeshi mobile data, so the APK is watched.

| Change | APK |
| --- | --- |
| skeleton + parser | 8.9 MB |
| the four font families, subset | 9.7 MB |
| Coil, Material 3, the article screen | 10.6 MB |
| the network layer (OkHttp, coroutines) | 10.6 MB |
| the feed, and navigation to an article | 10.6 MB |
| Room, and offline reading | 10.8 MB |
| Navigation Compose, search, deep links | 11.6 MB |
| the site's chrome, its icons, the session store | 11.6 MB |
| auth and onboarding, ten screens | 12.0 MB |

One trap already caught: pulling `material-icons-extended` in for TWO icons
took it to **17.0 MB**. `ArrowBack` and `Share` are both in the core set that
`material3` already brings, so the extended artifact bought nothing and cost
6.4 MB. Check the APK size when adding a dependency; do not add
`material-icons-extended` without checking whether the icon is already there.

## Porting a screen

The mobile web is the source of truth, and "port" means what it says: the
copy is verbatim, the field order is the site's, the states are the site's,
and where the site disagrees with itself the port disagrees with itself too.

Every screen here was built from a spec extracted by reading the web source
and then checked, adversarially, against that same source. What the checks
caught is the argument for doing it that way: the OTP boxes use
`--radius-card` and not `--radius-control`; the verify form's column gap is
12px where the sign-up form's is 16px; the code-dead card's title is semibold
and not bold; the resend button is disabled during ANY in-flight request and
not only during its cooldown. None of those would have been noticed by
looking at the screen.

**Three places the port does NOT copy the site, each because the site has a
defect — and this is the complete list.** They are logic, never look: nothing
here moves a control, changes a size or renames a button. A fourth needs the
founder's word, not a judgement made while writing a screen.

1. **The date of birth counts as answered only when all three boxes hold
   something.** The site's own check is `dateOfBirth.trim().length > 0` on a
   string it builds as `` `${day} / ${month} / ${year}` `` — which is
   `" /  / "` once any box has been touched and cleared, and never empty. So
   the Create Account button un-disables with no date entered, and four of the
   form's own error strings ("Enter your first name.", "Enter your last
   name.", "Enter your date of birth.", "Select your gender.") are
   unreachable. The intent here is the site's; the arithmetic is not.

2. **The resend button goes back to reading "Resend Code" once it is live
   again.** On the site `resendState` is `"sent"` for the rest of the mount,
   so a pressable button is labelled "Code resent" for as long as the screen
   is open. Here it says that only while the cooldown is running — while it is
   still true.

3. **A dead code is decided by the server's own error code, not by a regex
   over its prose.** The site tests `/expired|too many|attempts/i` on the
   message; this reads `TOO_MANY_ATTEMPTS` / `OTP_EXPIRED` and keeps the
   message test as a fallback. Measured against a real server: the statuses
   differ between those cases (403 vs 400) and the prose does not always.

**Two platform mechanics replace controls, not decisions.** The seven code
boxes are drawn from ONE invisible field instead of seven inputs, so the
platform's own autofill and backspace work and there is no focus to shuffle;
the country and region pickers are `ModalBottomSheet`s, which is the shape the
site already uses at that width. What a reader sees is unchanged — which is
the test any mechanic has to pass.

**The launch gate is `proxy.ts`, run in the app.** There is no gate between an
app and its own screens, so the same questions are asked in the same order:
verification before onboarding, because an unverified account is answered 403
by every profile write and the interests picker would be a screen whose only
button cannot work. `LaunchGateTest` pins that order.

The gate's two effects are not tidiness. The check has to start at once, but
`NavHost` has not set its graph on the controller at that moment, and
navigating first throws "Navigation graph has not been set" — on launch, for
every signed-in reader. The answer is parked in state and acted on when the
graph says it is ready. A test found that, not a run.

## Testing without a device

Three layers, cheapest first — and each is mutation-tested, meaning the code it
guards was deliberately broken and the test was watched to fail.

| Layer | Where | Cost |
| --- | --- | --- |
| Plain JVM | `:core:model` — the Tiptap parser, the script split | milliseconds |
| Coroutine | `:feature:discover` — the search debounce, in virtual time | milliseconds |
| Android unit | `:feature:reader` — what `ArticleText` builds | ~0.1s |
| **Real composition** | `:feature:reader`, `:feature:discover` — Robolectric | ~20s |
| **The whole graph** | `:app` — every bookween.com URL, into the real NavHost | ~20s |
| **A real server** | `:core:network` — the client against Better-Auth, opt-in | ~10s |

The session store is tested against a fake cipher, and that split is forced:
Robolectric has no AndroidKeyStore provider — `KeyStore.getInstance
("AndroidKeyStore")` throws "AndroidKeyStore not found", checked in this
container rather than assumed. So `KeystoreCipher` is the one class here with
no test, which is why it is thirty lines and does nothing but AES-GCM.

The third layer is the one worth knowing about: `ArticleReaderRenderTest` runs a
genuine Compose composition on the JVM through Robolectric and asserts what
reached the screen, not what the code assembled. Verified working on this exact
toolchain — Robolectric 4.16.1, Compose BOM 2024.10.01, AGP 8.13.0, JDK 21 —
rather than taken from a compatibility table, and mutation-tested by making
headings render nothing and watching it fail.

**Anything that measures TEXT needs `@GraphicsMode(NATIVE)`.** In Robolectric's
default mode text is not really measured: a `BasicText` at 18.sp came back 35dp
tall at fontScale 1, 2 AND 3. A whole font-scaling suite passed under it — not
because the layout was right, but because nothing scaled. With NATIVE the same
text measures 24 / 32 / 93 / 414dp at 1x / 1.5x / 2x / 3x, and the suite catches
a rule sized in fixed dp beside text sized in sp. It costs roughly twice the
wall clock, so it goes on the classes that need it rather than on the module.

**The search debounce is a plain suspend function, not the body of a
`LaunchedEffect`.** Testing a 300 ms pause through a composable means fighting
the frame clock; as `searchAfterPause` the pause is virtual time and a
cancelled keystroke is a `cancel()` call, so the property that actually matters
— a query abandoned mid-pause never reaches the network — is asserted directly
rather than inferred from what the screen drew.

Unit tests run on the DEBUG variant only, set explicitly in
`feature/reader/build.gradle.kts`. `ui-test-manifest` is a `debugImplementation`
because it merges a test-only activity into the manifest; on release the same
tests find no activity and fail with "Unable to resolve activity for Intent".

`robolectric.properties` pins `sdk=35` rather than following `compileSdk`.
Robolectric ships one android-all jar per API level and the newest it has is
what a test can run on; pinning means a Robolectric upgrade cannot silently
move which Android this is tested against.

## Building

```
cd apps/android
./gradlew :core:model:test      # the shared model, pure JVM
./gradlew :app:assembleDebug    # the Android half
```

`local.properties` (holding `sdk.dir`) is git-ignored: an SDK path is true for
exactly one machine. CI sets `ANDROID_HOME` instead, and so can you.

## Java 21, in four places at once

`gradle.properties`, `app/build.gradle.kts` (`compileOptions` and
`jvmToolchain`), `core/model/build.gradle.kts` and
`.github/workflows/android.yml` all say 21. This is not a style preference:

- Gradle resolves a toolchain by **exact** language version. Ask for 17 on a
  machine with only 21 and you get `Cannot find a Java installation on your
  machine matching languageVersion=17` and a failed build, not a fallback.
- Kotlin and Java targets disagreeing inside one module gives
  `Inconsistent JVM-target compatibility detected for tasks
  'compileDebugJavaWithJavac' (1.8) and 'compileDebugKotlin' (21)`.

Both were hit while setting this up. Change one, change all four.

## Versions

Every version is in `gradle/libs.versions.toml` and nowhere else. AGP 8.13.0
and Kotlin 2.0.21 were resolved and compiled together before either number was
written down, rather than taken from a compatibility table.

The Gradle wrapper JAR is committed, as it is in every Gradle project — and
because a committed JAR is code that every build runs, `android.yml` runs
`gradle/actions/wrapper-validation`, which checks it against the checksums
Gradle publishes. `gradle-wrapper.properties` also pins
`distributionSha256Sum`, so the distribution the wrapper downloads is verified
too.

## Building inside the Claude Code container

There is no Android SDK in the image. Installing one takes a few minutes and
about 500 MB:

```
curl -o /var/tmp/cmdline-tools.zip \
  https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip
mkdir -p /opt/android-sdk/cmdline-tools && cd /opt/android-sdk/cmdline-tools
unzip -q /var/tmp/cmdline-tools.zip && mv cmdline-tools latest
export ANDROID_HOME=/opt/android-sdk
yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses
$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager \
  "platform-tools" "platforms;android-36" "build-tools;36.0.0"
```

**Maven Central answers `429 Too Many Requests` on a cold cache** through the
container's egress proxy, and the failure reads like a broken build rather than
a rate limit. It is not a project problem — GitHub runners never see it. Pass
`--max-workers=1` and retry; Gradle keeps everything it already fetched, so
each attempt gets further and a few of them get through.
