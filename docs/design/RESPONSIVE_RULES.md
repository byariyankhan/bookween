# Responsive rules

How mobile and desktop are built in this codebase. Written 2026-08-27, after
finding the repo had drifted into two different patterns with nothing written
down to choose between them: 69 of 214 components responsive, 3 pages split
into separate mobile/desktop files.

## The rule

**One component, breakpoints. Split only when the information architecture
differs — not when the size does.**

Separate Figma boards for mobile and desktop are normal and expected. They do
not imply separate code. A designer produces a 375px board and a 1440px board;
the code implements both with `md:` classes in one file.

## The test

Before splitting a component, ask: **does the mobile version show different
things, or the same things arranged differently?**

- Same things, different arrangement → **one component, breakpoints**
- Genuinely different structure, order, or interaction model → **split**

Worked examples from this repo:

| Component | Verdict | Why |
|---|---|---|
| Bottom tab bar vs top navbar | **split** ✅ | Different elements, different interaction. Not one thing resized. |
| Writer profile | **should not be split** ❌ | `mobile-writer-profile.tsx` and `desktop-writer-profile.tsx` show the identical nine things — Articles, About, Series, Services, Followers, Follow, Message, Membership — in 759 lines across two files. A vertical list versus a 3-column grid is `grid-cols-1 md:grid-cols-3`. |
| Article editor toolbar | **split** ✅ | Mobile docks it to the bottom of the viewport; desktop inlines it. Different placement model. |
| Post card | **one component** ✅ | Different look per breakpoint is a `variant` prop, never a second card. |

## Why responsive is the default here

1. **Google recommends responsive design** — one URL, one HTML — over serving
   different markup per device. We have spent real effort on SEO; this is not
   the place to work against it.
2. **The widths between the two designs.** Two boards at 375px and 1440px say
   nothing about 820px. A hard split forces one breakpoint, and one of the two
   designs is wrong on every tablet. Breakpoints cover the continuum.
3. **One fix, not two.** On 2026-08-27 the member-only badge needed one edit in
   the responsive feed and two in the split profile. Five bugs were found that
   day; a fully split codebase would have needed ten fixes, and any one missed
   would have left a platform broken.
4. **A native app reuses none of this CODE — but all of this DESIGN.** Compose
   has no `<div>` and no Tailwind classes, so every `.tsx` file is web-only
   either way; what an app reuses as code is the API, the server logic and the
   shared lib, and keeping those clean is the real preparation. What it reuses
   as a SPECIFICATION is these components themselves: the founder's rule
   (2026-09-09, `apps/android/README.md`) is that whatever mobile web has,
   wherever it has it and however it looks, the app has that. So a native
   screen is written by reading the web component that renders the same data —
   never from the endpoint's shape with a design invented around it, which is
   the mistake that produced a badge drawn as a bare dot and a stats row with
   no icons.

## Never duplicated, on any platform

Regardless of whether a layout is split, these stay single:

- **Design tokens** — colors, spacing, radii, fonts. They live in
  `globals.css`. A hardcoded hex in a component is a bug.
- **Anything with logic** — hooks, API calls, formatters, validation. A
  duplicated logic bug is invisible until one platform breaks.
- **Data-shaped components** — post card, badges, avatars. If a change to it
  would be described as a *product* change ("show the member-only badge"), it
  is shared. If it would be described as a *layout* change ("cards go
  3-across"), it may be split.
- **Form controls** — buttons, inputs, toggles. The most expensive bugs live
  here: on 2026-08-27, a sub-cent rounding guard and an inverted membership
  toggle, both in controls.

## When a shared component must look different per breakpoint

Use a `variant` prop, not a second component:

```tsx
<PostCard variant="compact" />   // one file, two looks
```

`MembersOnlyBadge` already works this way — `variant="feed" | "locked" |
"member"` — three appearances, one place to fix the logic.

## The split pages we already have

`mobile-writer-profile` / `desktop-writer-profile`, the reader equivalents,
and the help page render **both trees into the HTML** and hide one with CSS
(`md:hidden` on one, `hidden md:block` on the other). Every visitor downloads
both. That is a Core Web Vitals cost on top of the maintenance cost.

They are not urgent to merge, and a 214-file reorganisation is not proposed:
big-bang refactors carry real breakage risk for no user-visible gain. The path
is: this rule applies to all new work from today; existing split pages are
merged when they are being touched anyway.

## If you disagree with a case

The test above is a default, not a law. Split something if you can say what is
structurally different about it — and write that reason in the file, so the
next person is not left guessing, which is how this repo ended up with two
patterns in the first place.
