# @bookween/design-tokens

Reads the web app's own stylesheet and source, and writes the same values out
for Kotlin and Swift.

It exists to answer one question the native apps cannot answer any other way:
**what colour, size, radius and line height does bookween.com actually render?**

## Why this is generated and not written

The founder's rule for the native apps is that the current mobile web UI is the
specification — no redesign, no normalising, no rounding onto a nicer scale.
That rule cannot be kept by a person retyping numbers into Kotlin, and this
repository already has the proof:

`apps/web/src/app/og/article/[slug]/route.tsx` carries a colour commented as
`--color-canvas`. Its value is `#060608`. `--color-canvas` has been `#0f0f0f`
since the palette was re-based on black. One file, one hand-copied hex, already
wrong and nobody noticed. Two more platforms would be two more chances, times
sixty-five custom properties and four hundred and eighty-nine distinct values.

So nothing here is typed. Everything is read.

## What it reads, and why it compiles rather than greps

Reading `globals.css` alone is not enough, and being wrong about that would be
invisible:

- Tailwind's default theme sets `--radius-xl: 0.75rem` (12px). Bookween's
  `@theme` block sets it to **20px**. Anyone porting a screen by looking up
  `rounded-xl` in Tailwind's documentation makes every sheet and large modal
  corner 8px too tight. The same is true of `rounded-xs` (6px here, 2px there)
  and `rounded-sm` (8px here, 4px there).
- `text-sm` carries a line height as well as a size, and the line height is
  `calc(1.25 / 0.875)` — a number no amount of reading the class name reveals.
- `bg-accent/10` compiles to a flat colour **plus** an `@supports` block holding
  the `color-mix` version, and the `@supports` version is what every current
  browser paints. Read only the flat one and every translucent surface in both
  apps renders at full opacity.

So the generator asks Tailwind. It uses Tailwind's own scanner (`oxide`) to find
the class candidates and Tailwind's own compiler to build them, which makes the
utility set here *the utility set that ships* rather than an approximation of
it. Both are resolved out of the web app's existing dependency tree, so this
package installs nothing and the lockfile does not move.

## Usage

```
node packages/design-tokens/bin/generate.mjs          # write generated/
node packages/design-tokens/bin/generate.mjs --check  # exit 1 if stale
```

`--check` runs in the deploy pipeline. That is what makes this a token system
rather than a nicer way to produce the same stale constants: a design value that
changes on the web and is not carried across fails the build, with the command
that fixes it in the error message.

## What comes out

| File | What it is |
| --- | --- |
| `generated/tokens.json` | The whole model: custom properties with their authored comments, the values in use by axis, the article typography, keyframes, fonts, and the census. |
| `generated/utility-map.json` | Every compiled class with its declarations resolved to literals. Look a web class up here when porting a screen. |
| `generated/BookweenTokens.kt` | Compose constants. |
| `generated/BookweenTokens.swift` | SwiftUI constants. |

Both generated files are structurally checked before they are written — braces,
duplicate declarations, legal identifiers, and any value that came out as
`undefined`, `NaN` or `null`. There is no Kotlin or Swift toolchain here, so
they cannot be compiled before being committed, and a generated file that does
not compile would be discovered by the first Android developer to open the
project.

That check has already paid for itself twice. A percentage has no pixel value,
so `${e.px}.dp` wrote `val pct54 = null.dp` thirteen times; percentages now have
their own `BookweenFraction` object, where both platforms have a real equivalent.
And `rounded-none` compiles to a *unitless* zero, which the reducer left without
a pixel value because it converts only px, rem and pt — one more line of Kotlin
that would not have compiled.

## The naming rule

A constant is named after its **value**, never its role: `sp13`, `dp14`,
`emneg0_015`. `sp13` can only ever mean thirteen pixels, so a Compose screen
reading `BookweenFontSize.sp13` is provably the same size as the web class
`text-[13px]` that produced it.

A name like `cardTitle` would be a judgement about what 13px is *for*, and the
first time two screens disagreed about that, someone would change a number to
fit the name. Naming a role is designing. This package does not design.

## What it deliberately does not do

- **It does not normalise.** The app renders 31 distinct font sizes and 9
  distinct corner radii. All 31 and all 9 come out the other side. Whether that
  set should be smaller is a design question, and not one a build script gets to
  answer.
- **It does not convert `em` through the root font size.** `em` is relative to
  the element's own font size, so `tracking-[-0.01em]` is −0.3px on a 30px
  heading and −0.13px on a 13px label. Flattening it to one number would be
  wrong at every size but one. `em` values stay `em`, and the platform applies
  them.
- **It does not pretend a CSS shadow is a platform shadow.** Compose derives its
  shadows from an elevation and a light source; SwiftUI's blur radius is roughly
  half the CSS one. The generated files list the CSS values as comments so the
  approximation is made knowingly, rather than emitting a number that looks
  authoritative and is not.
- **It does not touch the web app.** Nothing in `apps/web` imports this package.
  Phase 0 changes no production behaviour.

## Known limits, stated plainly

- `font-family` cannot be fully resolved from CSS: the stack is
  `var(--font-inter), var(--font-bengali)`, and next/font substitutes those at
  runtime. The families are read out of `layout.tsx` instead and listed in
  `BookweenFont`.
- Gradient stops resolve to Tailwind's runtime slots (`--tw-gradient-*`) and are
  composed at paint time. Six declarations out of 1,669 stay symbolic for this
  reason; they are marked `exact: false` in `tokens.json`.
- `rem` is converted at 16px. Nothing in the app changes the root font size, and
  `globals.css` states the assumption itself in the comment on
  `--breakpoint-wide`. If that ever changes, every `rem` in both apps moves and
  this constant is the one place to change.
