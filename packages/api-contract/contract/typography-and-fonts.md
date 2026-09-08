# Typography and fonts

Everything here was read out of the app: the four `next/font/google` calls in
`apps/web/src/app/layout.tsx`, and the 23 `@font-face` blocks emitted into
`.next/dev/static/css/app/layout.css`. Nothing is quoted from a font's
documentation.

One caveat on the source, stated because it changes what one paragraph below is
worth: that stylesheet came from a **development** build. Weight ranges, styles
and metric overrides are properties of the font files and are the same either
way. The set of `unicode-range` slices emitted is not necessarily — a production
build may prune more aggressively. Check it against a real `next build` before
using the subset paragraph to size a download.

The generated token files (`packages/design-tokens/generated/`) carry the sizes,
weights, line heights and letter spacings. This document carries the parts that
are not numbers.

---

## The four faces

| Family | Weight range | Styles | Subsets requested | CSS variable |
| --- | --- | --- | --- | --- |
| Inter | **100–900** variable | normal only | latin | `--font-inter` |
| Noto Sans Bengali | **100–900** variable | normal only | bengali | `--font-bengali` |
| Source Serif 4 | **200–900** variable | normal only | latin | `--font-source-serif` |
| Noto Serif Bengali | **100–900** variable | normal only | bengali | `--font-bengali-serif` |

All four are single variable files per subset. Android has supported variable
fonts since API 26 and Compose exposes the weight axis through
`FontVariation.weight()`; iOS has supported them since 13. So all four can be
bundled as one file each rather than as a nine-weight family, which matters on a
first install over a slow connection.

`layout.tsx` requests `latin` for the Latin faces and `bengali` for the Bengali
ones. The development build emits considerably more than that — seven ranges for
Inter including Cyrillic, Greek and Vietnamese, six for Source Serif 4, and
Latin ranges on both Bengali faces.

Whatever the production number turns out to be, the instruction for the apps is
the same, because it does not depend on it: a native app bundles **files**, not
`unicode-range` slices, and a browser downloading only the slice it needs has no
equivalent on a phone. So **subset every font file to the scripts this product
actually draws** — Latin and Bengali — before bundling. Skipping that step ships
several megabytes of Cyrillic and Greek glyphs to readers on the connections
this product is being built for.

### Two stacks, and the rule that separates them

    --font-sans:  var(--font-inter), var(--font-bengali)
    --font-serif: var(--font-source-serif), var(--font-bengali-serif), Georgia, "Times New Roman", serif

The rule, stated in `globals.css`: **writing is set in the serif, interface is
set in Inter.** Only an article's title and its body are serif. Nav, cards,
buttons, forms and settings all stay on the sans. A native port that applies the
serif more widely than that has redesigned the product.

### Bengali is a fallback, not a second theme

Inter has no Bengali glyphs, so a Bengali string in a "sans" context falls
through to Noto Sans Bengali by `unicode-range`. That fallthrough is per
character, inside one run of text, and the browser does it automatically.

`layout.tsx` records why it exists: with nothing Bengali in the declared stack,
browsers substituted an arbitrary system font, and a Bengali title rendered
**many times larger than its own `text-[36px]`**, overflowing the input it sat
in. The fix was giving the script a properly-metriced face.

Neither Compose nor SwiftUI falls back per character as freely as a browser
does. Both need the fallback declared — Compose through a `FontFamily` holding
both faces, iOS through a cascade list on the `UIFontDescriptor`. **Building the
family with only Inter reproduces the exact bug `layout.tsx` was written to
fix**, and it will not be noticed in English testing.

### No italic file is loaded

Every one of the 23 `@font-face` blocks is `font-style: normal`. Any italic on
the site — a `<em>` in an article — is **synthesised** by the browser slanting
the upright.

Both platforms also synthesise, and neither slants by the same angle as a
browser. Italic text will not match exactly. It is a small difference in a small
amount of text; it is recorded here so it is a known limit rather than a bug
report later.

### The pre-load metric overrides

The build emits a metric-matched fallback for each face, so the page does not
jump when the webfont arrives:

| Fallback | ascent-override | descent-override | line-gap-override |
| --- | --- | --- | --- |
| Inter Fallback | 90.44% | 22.52% | 0% |
| Noto Sans Bengali Fallback | 86.24% | 38.37% | 0% |
| Source Serif 4 Fallback | 87.87% | 28.41% | 0% |
| Noto Serif Bengali Fallback | 92.04% | 42.31% | 0% |

A native app bundles its fonts, so there is no load to cover and no override to
port. They are recorded because they are the honest answer to "what does the web
look like in the first 200ms", which is a question a screenshot comparison will
raise.

## Reproducing a CSS text style natively

**The unit itself is exact.** 1 CSS px = 1 dp = 1 pt for layout, at the same
reference density mobile Chrome's layout viewport uses. `text-[13px]` is `13.sp`
and `13pt`; `h-11` is `44.dp` and `44pt`. No scaling factor, no fudge.

**But which text unit is a decision, not a conversion.** Compose's `.sp`
multiplies by the reader's system font scale and `.dp` does not; SwiftUI's
`Font.custom(_:size:)` is fixed while `Font.custom(_:size:relativeTo:)` follows
Dynamic Type. At scale 1.0 both choices render identically to the web, so this
is invisible in testing — testers run at 1.0.

> **DECIDED, 2026-09-08 (founder): `.sp`, and support accessibility font
> scaling. Fidelity to the current mobile web UI holds at the default scale.**
>
> So: Compose uses `.sp` for every text size and SwiftUI uses
> `Font.custom(_:size:relativeTo:)`. At scale 1.0 both render identically to the
> web — that is the fidelity promise, and it is exact rather than approximate.
>
> What follows from it, and must be built rather than hoped for: **every height
> this app derives from line arithmetic becomes a minimum, not a fixed value.**
> The post card's `h-11` is exactly two 22px lines; the mobile header is `h-14`;
> the bottom nav is `h-[84px]` (`h-16` + `h-5`). Left fixed, those clip at scale
> 1.3. As minimums they hold their exact size at 1.0 and grow above it.
>
> The rejected alternative, recorded so the choice is not silently revisited:
> `.dp` with fixed sizes is pixel-identical to the web at *every* setting, and
> ignores an accessibility control both stores expect. Worth knowing either way —
> the web is not entirely unscaled: Chrome on Android applies its own
> text-scaling setting to px-sized text, iOS Safari does not.
>
> **This will not show up in testing.** At scale 1.0 the two options are
> indistinguishable, and testers run at 1.0. Every screen has to be checked at a
> large font scale deliberately, as a step in the definition of done — not
> noticed.

The three that are routinely got wrong:

- **`line-height`.** The used height is `L = ratio × fontSize` for a unitless
  value (`leading-[1.75]` on `text-[18px]` is 31.5px) and simply the number for
  an absolute one (`leading-[22px]` is 22px at any size). CSS then splits the
  half-leading `(L − contentArea) / 2` evenly above and below **every** line,
  the first and last included.

  **Compose** takes it directly — `lineHeight = L.sp` — but does not centre the
  leading by default, so the first and last lines sit tighter than a browser's.
  Three parameters fix it together:

      TextStyle(
        lineHeight = L.sp,
        lineHeightStyle = LineHeightStyle(
          alignment = LineHeightStyle.Alignment.Center,
          trim = LineHeightStyle.Trim.None,
        ),
        platformStyle = PlatformTextStyle(includeFontPadding = false),
      )

  With those, an n-line block measures exactly `n × L`. That is what makes the
  post card's `h-11` reproduce, because 44px is exactly two lines of
  `leading-[22px]` — a height pinned to line arithmetic, not chosen.

  **SwiftUI is where this goes wrong**, and the wrong version is the one that
  looks obvious. `.lineSpacing(x)` is extra space **between** lines only: it
  applies to the n−1 gaps and adds nothing outside the block. So the conversion
  needs the font's own default line height, `d` — `UIFont(name:size:).lineHeight`,
  which is ascent + descent + leading and is typically **1.15 to 1.25 times the
  point size, never equal to it**:

      lineSpacing        = L − d
      vertical padding   = (L − d) / 2  on the top and the bottom

  which totals `n·d + (n−1)(L−d) + 2·(L−d)/2 = n × L` exactly.

  > **Correction.** An earlier version of this document gave
  > `lineSpacing = fontSize × ratio − fontSize`. That is the same formula with
  > `d` replaced by the point size, and `d` is never the point size — so it
  > over-spaces every block in the app by roughly 15–25% of a line. It is
  > corrected here rather than quietly edited because it is exactly the sort of
  > plausible-looking arithmetic that would have shipped.

  Two further traps in the SwiftUI path:

  - **When `L < d`, `lineSpacing` would have to be negative and SwiftUI will not
    take it.** This app has such lines — the tight `leading-none` cases. There,
    `.lineSpacing` cannot be used at all: build an `AttributedString` with an
    `NSParagraphStyle` whose `minimumLineHeight` and `maximumLineHeight` are both
    `L`.
  - **`d` must be measured, never quoted.** Read it from the bundled file (hhea
    ascender/descender/lineGap over unitsPerEm) or from `UIFont` at runtime. It
    has not been measured for the four faces here.
- **`letter-spacing` in em.** Relative to the element's own font size:
  `tracking-[-0.01em]` is −0.3px on the 30px prose h1 and −0.13px on a 13px
  label. Compose has the unit natively — `letterSpacing = (-0.01).em`. SwiftUI's
  `.tracking` takes **points**, so `tracking_pt = em × fontSize_pt`:
  `tracking-[0.08em]` on `text-[11px]` is 0.88pt; `tracking-[0.4em]` on the
  admin OTP field's `text-lg` is 7.2pt. Pixel values pass straight through.
  This is why the generator refuses to flatten em to one number.

  **Do not apply tracking to Bengali text.** Space inserted inside a conjunct
  cluster is shaper-dependent, and the three shapers disagree. Every tracking
  site in the app today is an uppercase Latin label or the mono OTP field, so
  nothing is lost by making this a rule.
- **`font-weight` on a variable font.** Both platforms can hit any weight on the
  axis, but only if the variation axis is actually wired up. Without it they pick
  the nearest static instance and synthesise the rest — which is heavier and
  blurrier than the web, most visibly on Bengali.

## Bengali rendering will not match exactly, and that is not fixable

Bengali is a complex script: conjuncts, reordered vowel signs, and line-breaking
rules that differ between shaping engines. Chrome uses HarfBuzz, Android uses
HarfBuzz through Minikin, and iOS uses CoreText. Same font, same size, three
shapers.

What can be controlled: the font file, the size, the weight, and the line height.
What cannot: exactly where a long Bengali paragraph breaks, and precisely how
some conjuncts are composed.

So a screenshot comparison between web and native must be **per-element boxes
and colours, not a whole-page pixel diff**, and Bengali text blocks need a
tolerance that Latin ones do not. A verification method that demands a perfect
Bengali pixel match will fail forever and teach everyone to ignore it.
