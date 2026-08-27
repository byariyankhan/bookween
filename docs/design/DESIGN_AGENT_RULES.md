# Rules for design agents working on bookween

Hand this whole file to any design tool or AI agent (Figma agents, v0, other design assistants) before they touch this project. It has two jobs: keep every agent's output visually consistent with what's already shipped, and make sure whatever they hand back can be wired to real data and deployed by the integration agent (Claude Code, working directly in this repo) without a round trip to ask "what did you mean here?"

If a rule below conflicts with something a specific design brief says, the brief wins for that one page — but still leave the handoff notes described at the bottom.

## What bookween is

A text-first social/knowledge platform for writing and reading — essays, ideas, long-form discussion. Not a photo/video platform. Dark theme only, no light mode yet. Real users, real posts, real follows/comments/messages — this is a production app with a live database, not a static mockup site.

## 0. There is no @handle / username — stop designing one

This has come up repeatedly, so it gets its own rule at the top: **bookween has no username or @handle concept, full stop, and never will let a user pick one.** Don't design a "choose your handle" signup step, an "@username" field anywhere in settings, an "edit your handle" flow, or copy like "@johndoe" in a mock. There's nothing to wire that up to later — it would be designing a feature this product deliberately doesn't have.

What every user gets instead: a **profile ID, auto-generated at signup, never user-chosen or user-editable.** It's built from their name plus a number — first name + last name (lowercased, no separator, no spaces) + that person's **global signup sequence number across the whole site** (not tied to their name at all — it's just "which numbered account this was," starting at 100000). So the ~100,005th account ever created, regardless of name, becomes e.g. `ariyankhan100005`; a later, totally unrelated signup might become `nusratjahan100812`. The number is deliberately readable as "which customer number this was," not a random-looking string. The real profile URL is **`/id/{that-code}`** — e.g. `bookween.com/id/ariyankhan100005` — not `/u/`, not `/@handle`. There's no `/u/` redirect or any other legacy URL prefix to design around — the site has no real users yet, so there's nothing old to keep working.

If a design needs to show "the URL for this profile" anywhere (a share sheet, a settings page, a QR code, whatever), show it as `bookween.com/id/{code}` with the auto-generated code — never present it as something the user set or can change.

## 0.5. Mobile and desktop: two boards, one implementation

Design separate mobile and desktop boards — that is normal and expected, and
several screens genuinely need it. But know how they land in code: **one
component with breakpoints, not two files**, unless the two boards show
genuinely different THINGS rather than the same things arranged differently.

That distinction is worth holding while designing. A profile that is a
vertical list on mobile and a 3-column grid on desktop is one component. A
bottom tab bar versus a top navbar is two.

It also means: **design the middle.** Two boards at 375px and 1440px say
nothing about an 820px tablet, and something has to render there. If a layout
needs a specific behaviour between the two, say so in the handoff note rather
than leaving the integration agent to invent it.

The full rule, with worked examples from this repo, is in
`docs/design/RESPONSIVE_RULES.md`.

## 1. Design tokens — read them live, never hardcode a copied value

Every color, radius, spacing, and shadow token is defined once in **`apps/web/src/app/globals.css`** (the `:root` block, mirrored into `@theme inline` for Tailwind). That file is the single source of truth. **Before designing anything, open it and read the current values** — don't reuse hex codes from an old brief, a screenshot, or memory. Tokens get tuned over time (this has already happened once — an earlier brief in this same `docs/design/` folder has stale hex values that no longer match `globals.css`), and a design built against stale colors creates visible seams when it ships next to everything else.

Reference tokens by name in any handoff notes (`bg-surface`, `text-accent`, `border-border`), not by hex — that way if the token value changes later, the description still holds.

Current token groups (see the file for exact values, this list is just so you know what exists):
- Surfaces: `canvas`, `chrome`, `surface`, `surface-hover`, `brand-panel`, `input`, `popup`, `message-input`, `border`
- Text: `text`, `text-muted`, `text-faint`, `body`
- Brand: `accent`, `accent-hover`, `accent-contrast`
- Semantic: `gold`, `error`, `online`
- Avatar palette: `avatar-1` through `avatar-12` (see §3 below — this is a system, not a free color choice)
- Layout: `nav` height, `sidebar` width, `home`/`article`/`related` content widths
- Radius: `control` (~10px), `card` (~12px), `pill` (999px)

**Typography:** Inter (via `next/font/google`, exposed as `font-sans`). No serif anywhere. Don't introduce a second typeface without flagging it explicitly in your handoff notes as a deliberate proposal, not an assumption.

**Icons:** line icons, `strokeWidth` 1.6–1.8 (see `apps/web/src/components/ui/icons.tsx` for the existing set and exact weight) — not filled/solid icons, matching what's already shipped.

## 2. Reuse existing components — don't redesign global chrome per-page

The top nav (`Navbar`), the left sidebar, the profile dropdown, notifications/messages panels, and the post-card grid are **global** and already built. Reuse them unchanged. If a new page needs one of these, wrap it in the existing component — don't rebuild your own version of the nav bar because it's convenient for a mockup. A page-specific brief (like the existing `docs/design/post-page-brief.md`) will call this out explicitly when it applies; treat that as the default assumption everywhere else too.

New components go in `apps/web/src/components/<feature>/`, following the existing folder-per-feature pattern (`comments/`, `messages/`, `notifications/`, `search/`, etc.). Match the naming already in use rather than inventing a new convention.

## 3. The avatar system is not a free choice

There are two avatar renderers already built — use one of them, don't invent a third:
- **`UserAvatar`** (`components/ui/user-avatar.tsx`) — shows a real uploaded photo when one exists, falls back to initials on a colored circle when it doesn't. Use this for anything showing a specific real person (author byline, commenter, profile page).
- **`Avatar`** (`components/ui/avatar.tsx`) — initials-only, for places that only ever show fixture/placeholder people with no real backing user yet.

The fallback color isn't picked freely per design — it's one of the 12 `avatar-N` tokens, deterministically assigned per user id (see `colorForId`/`avatarHexForId` in `lib/feed-format.ts`). When mocking multiple people, just cycle through the 12 tokens in order; don't invent new avatar colors.

## 4. Design against realistic fixture data, shaped like the real thing

This app is built in two passes: a design/UI pass against placeholder data first, then a separate integration pass that wires it to the real database. **Your job is the first pass.** To make the second pass fast instead of a rewrite:

- Put placeholder data in `apps/web/src/lib/fixtures/<name>.ts`, typed, not inline in the component. Look at an existing fixture file first (`lib/fixtures/comments.ts`, `lib/fixtures/messages.ts`, etc.) and match its shape/style.
- **Model fields as if they were already real.** If a card shows a name, that name will eventually link to a real profile — so give the type a `profileHref?: string | null` (or similarly-named optional field) from the start, even if your fixture data never sets it. Optional + undefined-safe means the integration agent can populate it later without touching your component's rendering logic at all. This exact pattern is already used throughout the codebase (`WriterPreview.profileHref`, `CommentUser.profileHref`) — follow it rather than hardcoding a `<Link>` to a fake URL or, worse, a plain non-clickable `<span>` that someone has to notice and fix later.
- Same idea for images: give avatar/thumbnail fields an `image?: string | null`, default it to `null`/undefined in fixtures, and use `UserAvatar` (§3) so the real-photo path is already there waiting for real data.
- If a control needs to *do* something real eventually (follow a user, send a message, load more results), stub the handler clearly (e.g. a named no-op function with a comment) rather than wiring it to nothing silently — the integration agent needs to find every stub, not rediscover which buttons are decorative by clicking around.

## 5. Hard boundaries — do not touch

- No editing files under `apps/web/src/server/`, `apps/web/src/app/api/`, or `apps/web/src/server/db/` — that's real backend code touching the live database and production data. Design work stays in `components/`, `app/(public)/**/page.tsx` (markup only), and `lib/fixtures/`.
- Don't add new npm dependencies without flagging it loudly in your handoff note (name, why, size if it's not tiny) — someone has to install and audit it before it ships.
- Don't touch `apps/web/AI_HANDOFF.md` — that's the integration agent's own dated log of real backend work already shipped. Your notes go in a separate file (§6).
- Don't touch `apps/web/AGENTS.md` — it's auto-generated by the dev server and gets overwritten.
- If you're editing a component that's already wired to real data (check: does it import from `@/server/` or receive props from a page that does?), treat it as live — don't strip real props back down to fixture defaults to "simplify" the mockup. Ask/flag instead of guessing.

## 6. The handoff note — write one every time, before you stop

Create or append to **`apps/web/DESIGN_HANDOFF.md`** (a new file if it doesn't exist yet — mirror the dated-entry style of `AI_HANDOFF.md`: `## YYYY-MM-DD - <tool/agent name> - <short title>`). This is the one file the integration agent reads first before picking up your work. Each entry should cover:

1. **What you built** — which page(s)/component(s), in one or two sentences.
2. **Fixture data used** — which file(s) under `lib/fixtures/`, and what shape it assumes real data will eventually have.
3. **Every field that's a stand-in for real data** — spelled out explicitly: "the `followers` count is fixture-only, no real follow-count is wired here yet" is far more useful than leaving it implicit. Same for any stubbed button/handler from §4.
4. **New routes or files added** — full paths, so they're easy to find.
5. **New dependencies**, if any, and why.
6. **Open questions or deliberate deviations** from this rules file or from an existing token/pattern — flag them instead of silently doing something different, so the integration agent can decide whether to adjust the design system or the new work.
7. **Screenshot or Figma link**, if the tool can produce one — a picture of the intended result saves a render-and-compare step.

A short, honest note that says "this is fixture-only, here's exactly what's fake" is worth more than a polished one that leaves the integration agent to reverse-engineer which parts are real.
