# Design brief — Post / Article Reading Page

For designing bookween's individual post page (where someone reads a full essay/article). Hand this to a designer or an AI design tool as a self-contained brief — it carries the visual system already established on the homepage so the new screen stays consistent instead of inventing a new look.

## What bookween is

A text-first social platform for writing and reading — essays, ideas, literature, research, long-form discussion. Not a photo/video platform. The homepage is a feed of post cards from writers the user follows. This page is what opens when someone clicks into one of those posts: the actual reading experience, plus the social layer around it (reactions, comments, author info).

## Visual system already established (carry over exactly)

**Theme:** dark only, no light mode yet.

| Token | Hex | Use |
|---|---|---|
| `canvas` | `#0a0d13` | page background |
| `surface` | `#12161e` | cards, panels |
| `surface-hover` | `#171c26` | hover state on surfaces |
| `border` | `#232a36` | dividers, card borders |
| `text` | `#e7e9ee` | primary text |
| `text-muted` | `#8891a1` | secondary text, metadata |
| `text-faint` | `#4d5563` | tertiary/disabled text |
| `accent` | `#12b76a` | brand green — links, primary actions, active states |
| `accent-hover` | `#17c477` | accent hover |

Avatar palette (rotates per user): `#12b76a`, `#9c6ade`, `#4f8ef0`, `#ec6a72`, `#e0a63e`, `#c8577e`.

**Typography:** clean geometric sans-serif (Geist), no serif anywhere yet. Card titles are medium-weight, tight leading. Body metadata (author · read time · date) is small and muted.

**Chrome that stays identical on this page:** the top nav (logo, search, explore/notifications/bookmark icons, Write button, profile avatar) is global — reuse it unchanged, don't redesign it here.

**Component language:** rounded corners (`~8px`), 1px low-contrast borders instead of shadows, generous internal padding, icons are 1.75px-stroke line icons (not filled), circular initials-avatars with the palette above.

## What this screen needs to contain

**Header block**
- Post title (this is the one place a larger, more expressive type size is warranted — it's the reason someone is on the page)
- Author byline: avatar, name, a short "Follow" action if the reader doesn't already follow them, publish date, estimated read time
- Optional topic/category tag(s) — small pill-style labels
- Optional cover image — design both the with-cover and without-cover (title-only) states, since not every post will have one

**Body**
- The actual long-form content: needs to support headings (h2/h3), paragraphs, blockquotes, inline links, images with captions, and possibly footnotes — this is structured content (not a flat text blob), so the design should show at least one heading level and one blockquote in the mock so the type hierarchy is visible
- Reading column width matters more here than almost any other screen: keep body text in a constrained measure (roughly 65–75 characters per line), centered on the page, not full-width — this is a reading surface, not a dashboard
- A subtle reading-progress indicator (e.g. a thin bar at the very top of the viewport, or a percentage) is worth including — the platform's whole premise is rewarding actual reading, so surfacing progress fits the brand, not just decoration

**Engagement bar**
- Reaction/like, bookmark, share, and comment-count-as-jump-link — positioned either inline near the top or as a slim sticky rail on the side on wide viewports (your call, but pick one, not both)
- These map directly to feed-ranking signals (bookmarks, shares, meaningful replies are the important ones), so they should look substantial enough to invite the action, not buried

**Author card**
- A compact block (below the article or in a sidebar on wide screens) with the author's avatar, name, one-line bio, follow action, and maybe a "X followers" stat — this is where "follow an author after reading" happens, one of the platform's key discovery signals

**Comments**
- A threaded or flat list (your call) below the article: avatar, name, timestamp, comment text, and a reply affordance
- A comment composer (text input + submit) anchored at the top or bottom of the section

**Discovery footer**
- "More from this author" or "Related posts" — a small row of 2–3 compact cards (can reuse the homepage's post-card visual language at a smaller size) to keep reading momentum going after they finish

## States to design

1. Default — full article, with cover image, comments visible
2. No cover image — title-only header
3. Long article — show how a table-of-contents or jump-nav might work for a 15+ minute read, if you think it's warranted (optional, flag it as such rather than assuming)
4. Mobile width — single column, engagement bar likely collapses to a bottom-anchored bar

## Explicitly out of scope for this pass

Comment moderation UI, report/block flows, the actual post editor/composer (that's a separate "Write" screen), notification states. Keep this brief to the reading + engagement experience only.
