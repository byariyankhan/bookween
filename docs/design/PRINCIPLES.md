# Bookween — what the product is for, and what that forces

The founder stated the vision on 2026-08-28. It is written here because a
design system that is not anchored to a purpose drifts, and this one had:
the greys were never chosen, they were computed from an older palette with
the hue stripped out, and it showed.

## The vision, in his words

> Attention and focus are collapsing — short-form content and endless
> scrolling are eating them. At the same time writing is dying: writers are
> losing their identity and their audience as video platforms grow, and on
> social media anyone at all dispenses knowledge with nothing behind it.
>
> So: Bookween. Bring people back to reading and writing. Free them from
> the infinite scroll. Knowledge from **verified** people. Rebuild
> attention. A dopamine detox.

## What that forces on the design

These are not preferences. Each one follows from the sentence above, and
each one is a rule a future change can be checked against.

**1. Bookween never uses the infinite scroll.**
The mechanic the product exists to be an alternative to cannot be the
mechanic it ships. Feeds end. A page has a bottom. If a feed ever needs
more than one page it gets a deliberate "next" the reader chooses, never an
automatic fetch that makes stopping require a decision.

**2. Numbers do not shout.**
View, like and comment counts are information, not a reward. They are set
in the quiet text colour, at text size, with no accent fill. A count that
glows is a slot machine.

**3. Red means danger. Never "look at me".**
Delete, destroy, error, warning. An unread badge is not danger — it is the
brand green. This is why the notification count and the notification badge
palette were both changed on 2026-08-28: a red pill on a bell is the exact
attention mechanic this product is arguing against.

**4. The writing outranks the picture.**
On a card, the title carries more weight than the thumbnail. The reader is
choosing something to READ.

**5. The verification badge is the promise.**
"Knowledge from verified people" is the product's whole claim. The badge
that says a writer was reviewed by a human is not decoration and is never
the first thing trimmed for space.

**6. Reading comfort IS the feature.**
Not polish on top of the feature — the feature. The article body is
19px/1.75 in a 680px column, which is ~72 characters per line. (It was
16px in a 752px column: **94 characters**, well past where the eye starts
losing the next line, on a site whose purpose is long reading.) Any change
that widens the measure or shrinks the body has to justify itself against
this line.

**7. The page is calm.**
Low saturation, few colours, little motion. One accent hue. The eye should
have nowhere to go except the words. `prefers-reduced-motion` is honoured
everywhere, including in JS-driven animation where a CSS rule cannot reach.

## The brand colour

Green, dark, natural — the founder's constraint, restated 2026-08-28.
`--color-accent: #0f6b57` is that colour and it is a **fill**: buttons,
filled badges, the brand mark. It measures 3.1:1 as text, so it is never
used as text. `--color-accent-bright: #1eb897` is the same hue lifted until
it is readable (8:1) and is the one used for links, chips and anything set
in type. Two greens, one hue. Presence (`--color-online`) stays its own
green because it is a status colour, not the brand.

## Type

**Writing is set in the serif. Interface is set in Inter.** Source Serif 4
(with Noto Serif Bengali) carries the article's title and body — the places
a reader is actually reading. Everything else — nav, cards, buttons, forms,
settings — is Inter. A serif on a 16px card title wrapped in stats and
buttons competes with the chrome instead of reading as writing, so feed
cards stay sans on purpose.

## Shape

**Radius belongs to the size of the thing.** A pill means "small,
self-contained token": a chip, a tag, a count, an avatar. On a 48px
full-width button it reads as a lozenge. Buttons and inputs are
`rounded-control` (10px), containers are `rounded-card` (14px), sheets are
`rounded-xl` (20px), and a radius that is not on the scale in `globals.css`
is a bug.

## A note on the Figma frames

The founder drew them himself, to communicate options — he is not a
designer and has said so. They are **intent, not a specification.** Where a
frame's number loses to a measured rule (the 800px reading column against
characters-per-line, for one), the rule wins and the deviation gets written
down.

## Where the rest of the system lives

- Colour ladder, radius scale, type: `apps/web/src/app/globals.css`, at the
  top, with the measurements that produced each value.
- Screen-by-screen map: `docs/design/SECTION_MAP.md`
- One component at two widths: `docs/design/RESPONSIVE_RULES.md`
- Rules for design tools working on this repo: `docs/design/DESIGN_AGENT_RULES.md`
