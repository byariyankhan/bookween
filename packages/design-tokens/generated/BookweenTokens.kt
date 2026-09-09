// GENERATED FILE — DO NOT EDIT BY HAND.
//
// Every value below was read out of the web app and compiled by Tailwind
// 4.3.3 — the same compiler the production build uses — so these
// are the numbers the website renders, not numbers someone read off a screen.
//
//   source stylesheet : apps/web/src/app/globals.css
//   fonts declared in : apps/web/src/app/layout.tsx
//   root font size    : 16px (rem values are converted at this rate)
//   utilities compiled: 1389
//
// Regenerate with:  node packages/design-tokens/bin/generate.mjs
// Verify in CI with: node packages/design-tokens/bin/generate.mjs --check
//
// If a value here looks wrong, the web is wrong too — fix it there and
// regenerate. Editing this file makes the apps disagree with the site.

package com.bookween.tokens

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp


/** The named palette, straight from :root in globals.css. */
object BookweenPalette {
    // The ground was #0a0a0d — L* 2.8, essentially black — and the running
    // prose on it was #c3c3c8 at L* 78.9. Measured against the reading app
    // the founder held it up beside (background L* 7.7, body text L* 94.1,
    // 15.5:1), ours was FIVE L* darker under text FIFTEEN L* dimmer: high
    // contrast on paper, washed out to read. The whole ladder is lifted here
    // rather than the article alone — a reading page at one darkness and a
    // feed at another would read as two products. Every rung moved together,
    // so the steps between them are the same or larger than before, and no
    // component had to change.
    //
    // SOFTENED, same day (founder: with the ground lifted, the cards read as
    // a different, worse colour). He was right, and the reason is that
    // lifting the ground made an unchanged step LOUDER: canvas to card was
    // +6.7 L* before and +8.1 after, and the same difference shows more the
    // lighter both sides are. The stack above the canvas is compressed here —
    // card is +5.7 now — and the input goes UNDER the card rather than
    // between it and the canvas, which is what a field inset into a surface
    // should be anyway. The canvas itself does not move; he likes it.
    //
    // One consequence had to be paid for: on a softer card, muted text at
    // #82828a fell to 4.20:1, under AA. --color-text-muted is #96969f now,
    // which clears 4.5 on every ground it is set on.
    //
    // RE-BASED ON BLACK, same day, founder's call: match YouTube's ground.
    // The canvas is its #0f0f0f (L* 4.3) and the neutral cast is dropped —
    // these are true greys now, not the faintly cool ones the palette
    // carried. That the reading page survives going darker is entirely
    // because of the OTHER half of the earlier fix: the washed-out feeling
    // was the body text at L* 78.9, not the ground, and with body now at
    // L* 92 the article measures 15.7:1 on this black — slightly BETTER
    // than the app the founder held it up beside (15.5:1). The rungs keep
    // their order and their gentle spacing: card is +6.0 L* over the
    // canvas, and `raised` lands on YouTube's own chip grey (#272727), the
    // border on its own divider (#303030).
    val canvas = Color(0xFF0F0F0F)  // --color-canvas = #0f0f0f
    val chrome = Color(0xFF161616)  // --color-chrome = #161616
    val surface = Color(0xFF1C1C1C)  // --color-surface = #1c1c1c
    val surfaceHover = Color(0xFF232323)  // --color-surface-hover = #232323
    // Menus, popups, modals — the rung above a card.
    val raised = Color(0xFF272727)  // --color-raised = #272727
    val brandPanel = Color(0xFF161616)  // --color-brand-panel = #161616
    val input = Color(0xFF131313)  // --color-input = #131313
    val popup = Color(0xFF272727)  // --color-popup = #272727
    val messageInput = Color(0xFF131313)  // --color-message-input = #131313
    val border = Color(0xFF303030)  // --color-border = #303030
    // For a divider that has to carry real weight (a table rule, a focused
    // field) rather than whisper.
    val borderStrong = Color(0xFF3F3F3F)  // --color-border-strong = #3f3f3f
    // The post card's surface. Same value as --color-surface today and named
    // separately on purpose: they are different roles, and a later retheme
    // has to be able to move one without dragging the other with it.
    val card = Color(0xFF1C1C1C)  // --color-card = #1c1c1c
    // Loading bones. Two shades — a quiet one for body lines, a brighter one
    // for what carries the eye (a title, an avatar) — each with the highlight
    // its shimmer sweeps.
    // THEY LIVE HERE, NOT IN THE SKELETON COMPONENT, and that is the point:
    // as literal hexes over there they have been left behind by a repaint
    // TWICE. First the blue slate the frames drew, stranded when the ramp
    // went neutral; then the faintly cool greys that replaced it, stranded
    // again when the ramp went true grey — so every loading screen in the app
    // shimmered blue on a grey page. Three of the four are aliases, so a
    // third repaint of the ladder carries them along on its own.
    val bone = Color(0xFF272727)  // --color-bone = #272727  (declared as var(--color-raised))
    val boneSheen = Color(0xFF303030)  // --color-bone-sheen = #303030  (declared as var(--color-border))
    val boneStrong = Color(0xFF3F3F3F)  // --color-bone-strong = #3f3f3f  (declared as var(--color-border-strong))
    // The one real value: the bright bone's highlight sits ABOVE the ladder's
    // top rung, so there is nothing to alias — one step past border-strong,
    // the same spacing the pair above it uses. Deliberately not in the @theme
    // block; nothing needs a bg-bone-* utility, it is only ever read by the
    // two classes at the bottom of this file.
    val boneStrongSheen = Color(0xFF484848)  // --color-bone-strong-sheen = #484848
    val text = Color(0xFFEDEEE9)  // --color-text = #edeee9
    // The auth frames express secondary text as white at 68% and 50% over the
    // canvas. Flattened to solid tokens here: a token can be reasoned about
    // and reused, and alpha over an unknown parent surface is not the same
    // colour twice.
    val textSecondary = Color(0xFFB0B0B6)  // --color-text-secondary = #b0b0b6
    val textMuted = Color(0xFF96969F)  // --color-text-muted = #96969f
    // ~2.9:1 on canvas — for a mark or a rule, NEVER for text a reader has to
    // read.
    val textFaint = Color(0xFF70707A)  // --color-text-faint = #70707a
    // Running prose — an article's own text. L* 92, near-white, 14.8:1 on the
    // canvas: what the eye reads as crisp. It sits one hair under
    // --color-text so a heading still leads, and the difference between them
    // is carried by size and weight, the way print does it.
    val body = Color(0xFFE8E8EC)  // --color-body = #e8e8ec
    // The fill. Unchanged: this is the founder's brand green, and white on it
    // measures 5.5:1. It is a FILL colour and nothing else.
    val accent = Color(0xFF0F6B57)  // --color-accent = #0f6b57
    val accentHover = Color(0xFF15816A)  // --color-accent-hover = #15816a
    val accentContrast = Color(0xFFEDEEE9)  // --color-accent-contrast = #edeee9
    // The auth primary button is a vertical gradient, not a flat fill.
    val accentGradientTo = Color(0xFF0A8B6E)  // --color-accent-gradient-to = #0a8b6e
    // The brand green set in TYPE — links, chips, badges, inline accents.
    // Same hue as the fill (167), lifted until it is actually readable:
    // 8.0:1 on canvas against the fill's 3.1:1. This one value replaces both
    // the old #1fe056 (a 137-hue green that clashed with every other green on
    // the page) and #62b9a5.
    val accentBright = Color(0xFF1EB897)  // --color-accent-bright = #1eb897
    val accentSoft = Color(0xFF1EB897)  // --color-accent-soft = #1eb897
    val gold = Color(0xFFC9956B)  // --color-gold = #c9956b
    val error = Color(0xFFE53E3E)  // --color-error = #e53e3e
    val online = Color(0xFF31C850)  // --color-online = #31c850
    // Admin dashboard surfaces (Figma "Bookween UI" dashboard frames, 386:*).
    // Scoped to /admin on purpose: canvas, accent, text and text-muted are
    // already shared with the consumer app and map 1:1 to the frames, but the
    // dashboard's card/sidebar shades and hairline border are its own, so
    // redesigning it must not shift every surface on the public site.
    val adminSidebar = Color(0xFF0D1117)  // --color-admin-sidebar = #0d1117
    val adminSurface = Color(0xFF161B22)  // --color-admin-surface = #161b22
    val adminBorder = Color(0x267A8A8F)  // --color-admin-border = rgba(122, 138, 143, 0.15)
    // Chart/series colors for the dashboard's donut. CVD-validated against the
    // card surface (worst adjacent pair dE 13.3 protan / 15.3 tritan, both well
    // clear of the 8 threshold); the legend still carries real numbers so
    // identity is never color-alone.
    val adminWarning = Color(0xFFF59E0B)  // --color-admin-warning = #f59e0b
    val adminDanger = Color(0xFFF87171)  // --color-admin-danger = #f87171
    val adminPositive = Color(0xFF16A34A)  // --color-admin-positive = #16a34a
    val avatar1 = Color(0xFF1E7864)  // --color-avatar-1 = #1e7864
    val avatar2 = Color(0xFF8C50A0)  // --color-avatar-2 = #8c50a0
    val avatar3 = Color(0xFF285AA0)  // --color-avatar-3 = #285aa0
    val avatar4 = Color(0xFFB43C50)  // --color-avatar-4 = #b43c50
    val avatar5 = Color(0xFF146450)  // --color-avatar-5 = #146450
    val avatar6 = Color(0xFF503C8C)  // --color-avatar-6 = #503c8c
    val avatar7 = Color(0xFFA06428)  // --color-avatar-7 = #a06428
    val avatar8 = Color(0xFF285078)  // --color-avatar-8 = #285078
    val avatar9 = Color(0xFF642850)  // --color-avatar-9 = #642850
    val avatar10 = Color(0xFF3C825A)  // --color-avatar-10 = #3c825a
    val avatar11 = Color(0xFF965032)  // --color-avatar-11 = #965032
    val avatar12 = Color(0xFF326496)  // --color-avatar-12 = #326496
}

/**
 * Every colour the compiled stylesheet actually paints, including the
 * alpha variants Tailwind builds with color-mix (bg-accent/10 and friends).
 */
object BookweenColorsUsed {
    // web: [&_.drawer-input]:bg-admin-sidebar .drawer-input, bg-admin-sidebar, hover:bg-admin-sidebar:hover, hover:bg-admin-sidebar/60:hover
    val cFF0D1117 = Color(0xFF0D1117)  // #0d1117
    // web: bg-canvas, bg-canvas/80, border-canvas, text-canvas
    val cFF0F0F0F = Color(0xFF0F0F0F)  // #0f0f0f
    // web: [&_.drawer-input]:focus:border-accent .drawer-input:focus, bg-accent, bg-accent/[0.06], bg-accent/[0.08], bg-accent/[0.12], bg-accent/[0.13], +34 more
    val cFF0F6B57 = Color(0xFF0F6B57)  // #0f6b57
    // web: bg-input, bg-message-input, hover:bg-message-input:hover
    val cFF131313 = Color(0xFF131313)  // #131313
    // web: bg-avatar-5
    val cFF146450 = Color(0xFF146450)  // #146450
    // web: hover:bg-accent-hover:hover, hover:text-accent-hover:hover, md:hover:bg-accent-hover:hover
    val cFF15816A = Color(0xFF15816A)  // #15816a
    // web: bg-chrome
    val cFF161616 = Color(0xFF161616)  // #161616
    // web: bg-admin-surface
    val cFF161B22 = Color(0xFF161B22)  // #161b22
    // web: bg-admin-positive, text-admin-positive
    val cFF16A34A = Color(0xFF16A34A)  // #16a34a
    // web: bg-card, bg-card/40, bg-card/60, bg-surface, bg-surface/40, hover:bg-card:hover, +3 more
    val cFF1C1C1C = Color(0xFF1C1C1C)  // #1c1c1c
    // web: bg-avatar-1
    val cFF1E7864 = Color(0xFF1E7864)  // #1e7864
    // web: bg-accent-bright, bg-accent-soft, border-accent-bright/30, border-accent-bright/40, hover:text-accent-bright:hover, text-accent-bright, +1 more
    val cFF1EB897 = Color(0xFF1EB897)  // #1eb897
    // web: bg-surface-hover, border-surface-hover, hover:bg-surface-hover:hover, hover:border-surface-hover:hover
    val cFF232323 = Color(0xFF232323)  // #232323
    // web: bg-popup, bg-raised
    val cFF272727 = Color(0xFF272727)  // #272727
    // web: bg-avatar-8
    val cFF285078 = Color(0xFF285078)  // #285078
    // web: bg-avatar-3
    val cFF285AA0 = Color(0xFF285AA0)  // #285aa0
    // web: bg-border, border-border, border-border/60, border-border/70, md:border-border, wide:border-border
    val cFF303030 = Color(0xFF303030)  // #303030
    // web: bg-online, bg-online/12, text-online
    val cFF31C850 = Color(0xFF31C850)  // #31c850
    // web: bg-avatar-12
    val cFF326496 = Color(0xFF326496)  // #326496
    // web: bg-avatar-10
    val cFF3C825A = Color(0xFF3C825A)  // #3c825a
    // web: bg-border-strong, border-border-strong
    val cFF3F3F3F = Color(0xFF3F3F3F)  // #3f3f3f
    // web: bg-avatar-6
    val cFF503C8C = Color(0xFF503C8C)  // #503c8c
    // web: text-[#5ea3e0]
    val cFF5EA3E0 = Color(0xFF5EA3E0)  // #5ea3e0
    // web: bg-avatar-9
    val cFF642850 = Color(0xFF642850)  // #642850
    // web: bg-text-faint, text-text-faint
    val cFF70707A = Color(0xFF70707A)  // #70707a
    // web: bg-avatar-2
    val cFF8C50A0 = Color(0xFF8C50A0)  // #8c50a0
    // web: bg-avatar-11
    val cFF965032 = Color(0xFF965032)  // #965032
    // web: bg-text-muted, border-text-muted, border-text-muted/15, border-text-muted/30, border-text-muted/50, border-text-muted/60, +13 more
    val cFF96969F = Color(0xFF96969F)  // #96969f
    // web: bg-avatar-7
    val cFFA06428 = Color(0xFFA06428)  // #a06428
    // web: text-text-secondary, wide:text-text-secondary
    val cFFB0B0B6 = Color(0xFFB0B0B6)  // #b0b0b6
    // web: bg-avatar-4
    val cFFB43C50 = Color(0xFFB43C50)  // #b43c50
    // web: bg-gold/15, text-gold
    val cFFC9956B = Color(0xFFC9956B)  // #c9956b
    // web: bg-[#DC3C3C]
    val cFFDC3C3C = Color(0xFFDC3C3C)  // #DC3C3C
    // web: bg-error, bg-error/10, bg-error/12, bg-error/15, bg-error/20, border-error, +9 more
    val cFFE53E3E = Color(0xFFE53E3E)  // #e53e3e
    // web: text-body
    val cFFE8E8EC = Color(0xFFE8E8EC)  // #e8e8ec
    // web: [&_.drawer-input]:text-text .drawer-input, bg-text, border-accent-contrast/30, border-accent-contrast/40, group-hover:text-text:is(:where(.group):hover *), hover:bg-text/10:hover, +12 more
    val cFFEDEEE9 = Color(0xFFEDEEE9)  // #edeee9
    // web: bg-admin-warning/12, border-admin-warning, text-admin-warning
    val cFFF59E0B = Color(0xFFF59E0B)  // #f59e0b
    // web: bg-admin-danger, bg-admin-danger/12, border-admin-danger, border-admin-danger/40, border-admin-danger/60, hover:bg-admin-danger/10:hover, +2 more
    val cFFF87171 = Color(0xFFF87171)  // #f87171
    // web: bg-white, text-white
    val cFFFFFFFF = Color(0xFFFFFFFF)  // #fff
    // web: bg-black/25
    val c40000000 = Color(0x40000000)  // color-mix(in oklab, #000 25%, transparent)
    // web: bg-black/50
    val c80000000 = Color(0x80000000)  // color-mix(in oklab, #000 50%, transparent)
    // web: bg-black/55
    val c8C000000 = Color(0x8C000000)  // color-mix(in oklab, #000 55%, transparent)
    // web: bg-black/60
    val c99000000 = Color(0x99000000)  // color-mix(in oklab, #000 60%, transparent)
    // web: bg-black/70
    val cB3000000 = Color(0xB3000000)  // color-mix(in oklab, #000 70%, transparent)
    // web: hover:bg-black/80:hover
    val cCC000000 = Color(0xCC000000)  // color-mix(in oklab, #000 80%, transparent)
    // web: hover:bg-admin-sidebar/60:hover
    val c990D1117 = Color(0x990D1117)  // color-mix(in oklab, #0d1117 60%, transparent)
    // web: bg-canvas/80
    val cCC0F0F0F = Color(0xCC0F0F0F)  // color-mix(in oklab, #0f0f0f 80%, transparent)
    // web: bg-accent/10, hover:bg-accent/10:hover, md:bg-accent/10
    val c1A0F6B57 = Color(0x1A0F6B57)  // color-mix(in oklab, #0f6b57 10%, transparent)
    // web: bg-accent/[0.12], bg-accent/12
    val c1F0F6B57 = Color(0x1F0F6B57)  // color-mix(in oklab, #0f6b57 12%, transparent)
    // web: bg-accent/[0.13]
    val c210F6B57 = Color(0x210F6B57)  // color-mix(in oklab, #0f6b57 13%, transparent)
    // web: bg-accent/[0.15], bg-accent/15
    val c260F6B57 = Color(0x260F6B57)  // color-mix(in oklab, #0f6b57 15%, transparent)
    // web: bg-accent/[0.18]
    val c2E0F6B57 = Color(0x2E0F6B57)  // color-mix(in oklab, #0f6b57 18%, transparent)
    // web: bg-accent/20, hover:bg-accent/20:hover, md:hover:bg-accent/20:hover
    val c330F6B57 = Color(0x330F6B57)  // color-mix(in oklab, #0f6b57 20%, transparent)
    // web: border-accent/25
    val c400F6B57 = Color(0x400F6B57)  // color-mix(in oklab, #0f6b57 25%, transparent)
    // web: border-accent/30
    val c4D0F6B57 = Color(0x4D0F6B57)  // color-mix(in oklab, #0f6b57 30%, transparent)
    // web: bg-accent/35, border-accent/35
    val c590F6B57 = Color(0x590F6B57)  // color-mix(in oklab, #0f6b57 35%, transparent)
    // web: bg-accent/4
    val c0A0F6B57 = Color(0x0A0F6B57)  // color-mix(in oklab, #0f6b57 4%, transparent)
    // web: bg-accent/40, border-accent/40, md:border-accent/40
    val c660F6B57 = Color(0x660F6B57)  // color-mix(in oklab, #0f6b57 40%, transparent)
    // web: hover:bg-accent/45:hover
    val c730F6B57 = Color(0x730F6B57)  // color-mix(in oklab, #0f6b57 45%, transparent)
    // web: bg-accent/[0.06]
    val c0F0F6B57 = Color(0x0F0F6B57)  // color-mix(in oklab, #0f6b57 6%, transparent)
    // web: border-accent/60
    val c990F6B57 = Color(0x990F6B57)  // color-mix(in oklab, #0f6b57 60%, transparent)
    // web: bg-accent/[0.08], bg-accent/8, hover:bg-accent/8:hover
    val c140F6B57 = Color(0x140F6B57)  // color-mix(in oklab, #0f6b57 8%, transparent)
    // web: bg-card/40, bg-surface/40
    val c661C1C1C = Color(0x661C1C1C)  // color-mix(in oklab, #1c1c1c 40%, transparent)
    // web: bg-card/60
    val c991C1C1C = Color(0x991C1C1C)  // color-mix(in oklab, #1c1c1c 60%, transparent)
    // web: border-accent-bright/30
    val c4D1EB897 = Color(0x4D1EB897)  // color-mix(in oklab, #1eb897 30%, transparent)
    // web: border-accent-bright/40
    val c661EB897 = Color(0x661EB897)  // color-mix(in oklab, #1eb897 40%, transparent)
    // web: border-border/60
    val c99303030 = Color(0x99303030)  // color-mix(in oklab, #303030 60%, transparent)
    // web: border-border/70
    val cB3303030 = Color(0xB3303030)  // color-mix(in oklab, #303030 70%, transparent)
    // web: bg-[#3182ce]/15
    val c263182CE = Color(0x263182CE)  // color-mix(in oklab, #3182ce 15%, transparent)
    // web: bg-online/12
    val c1F31C850 = Color(0x1F31C850)  // color-mix(in oklab, #31c850 12%, transparent)
    // web: border-text-muted/15, text-text-muted/15
    val c2696969F = Color(0x2696969F)  // color-mix(in oklab, #96969f 15%, transparent)
    // web: border-text-muted/30
    val c4D96969F = Color(0x4D96969F)  // color-mix(in oklab, #96969f 30%, transparent)
    // web: hover:border-text-muted/40:hover
    val c6696969F = Color(0x6696969F)  // color-mix(in oklab, #96969f 40%, transparent)
    // web: border-text-muted/50, hover:border-text-muted/50:hover, placeholder:text-text-muted/50::placeholder, text-text-muted/50
    val c8096969F = Color(0x8096969F)  // color-mix(in oklab, #96969f 50%, transparent)
    // web: border-text-muted/60
    val c9996969F = Color(0x9996969F)  // color-mix(in oklab, #96969f 60%, transparent)
    // web: placeholder:text-text-muted/65::placeholder
    val cA696969F = Color(0xA696969F)  // color-mix(in oklab, #96969f 65%, transparent)
    // web: text-text-muted/70
    val cB396969F = Color(0xB396969F)  // color-mix(in oklab, #96969f 70%, transparent)
    // web: bg-gold/15
    val c26C9956B = Color(0x26C9956B)  // color-mix(in oklab, #c9956b 15%, transparent)
    // web: bg-error/10, hover:bg-error/10:hover, md:bg-error/10
    val c1AE53E3E = Color(0x1AE53E3E)  // color-mix(in oklab, #e53e3e 10%, transparent)
    // web: bg-error/12
    val c1FE53E3E = Color(0x1FE53E3E)  // color-mix(in oklab, #e53e3e 12%, transparent)
    // web: bg-error/15
    val c26E53E3E = Color(0x26E53E3E)  // color-mix(in oklab, #e53e3e 15%, transparent)
    // web: bg-error/20
    val c33E53E3E = Color(0x33E53E3E)  // color-mix(in oklab, #e53e3e 20%, transparent)
    // web: hover:bg-error/25:hover
    val c40E53E3E = Color(0x40E53E3E)  // color-mix(in oklab, #e53e3e 25%, transparent)
    // web: border-error/40
    val c66E53E3E = Color(0x66E53E3E)  // color-mix(in oklab, #e53e3e 40%, transparent)
    // web: border-error/50
    val c80E53E3E = Color(0x80E53E3E)  // color-mix(in oklab, #e53e3e 50%, transparent)
    // web: hover:bg-error/[0.08]:hover
    val c14E53E3E = Color(0x14E53E3E)  // color-mix(in oklab, #e53e3e 8%, transparent)
    // web: hover:bg-text/10:hover
    val c1AEDEEE9 = Color(0x1AEDEEE9)  // color-mix(in oklab, #edeee9 10%, transparent)
    // web: hover:bg-text/3:hover
    val c08EDEEE9 = Color(0x08EDEEE9)  // color-mix(in oklab, #edeee9 3%, transparent)
    // web: border-accent-contrast/30, placeholder:text-text/30::placeholder
    val c4DEDEEE9 = Color(0x4DEDEEE9)  // color-mix(in oklab, #edeee9 30%, transparent)
    // web: border-accent-contrast/40
    val c66EDEEE9 = Color(0x66EDEEE9)  // color-mix(in oklab, #edeee9 40%, transparent)
    // web: text-accent-contrast/70, text-text/70
    val cB3EDEEE9 = Color(0xB3EDEEE9)  // color-mix(in oklab, #edeee9 70%, transparent)
    // web: bg-admin-warning/12
    val c1FF59E0B = Color(0x1FF59E0B)  // color-mix(in oklab, #f59e0b 12%, transparent)
    // web: hover:bg-admin-danger/10:hover
    val c1AF87171 = Color(0x1AF87171)  // color-mix(in oklab, #f87171 10%, transparent)
    // web: bg-admin-danger/12
    val c1FF87171 = Color(0x1FF87171)  // color-mix(in oklab, #f87171 12%, transparent)
    // web: border-admin-danger/40
    val c66F87171 = Color(0x66F87171)  // color-mix(in oklab, #f87171 40%, transparent)
    // web: border-admin-danger/60
    val c99F87171 = Color(0x99F87171)  // color-mix(in oklab, #f87171 60%, transparent)
    // web: hover:bg-admin-danger/85:hover
    val cD9F87171 = Color(0xD9F87171)  // color-mix(in oklab, #f87171 85%, transparent)
    // web: hover:bg-white/[0.02]:hover
    val c05FFFFFF = Color(0x05FFFFFF)  // color-mix(in oklab, #fff 2%, transparent)
    // web: hover:bg-white/[0.03]:hover
    val c08FFFFFF = Color(0x08FFFFFF)  // color-mix(in oklab, #fff 3%, transparent)
    // web: bg-white/[0.04], hover:bg-white/[0.04]:hover
    val c0AFFFFFF = Color(0x0AFFFFFF)  // color-mix(in oklab, #fff 4%, transparent)
    // web: bg-white/[0.05]
    val c0DFFFFFF = Color(0x0DFFFFFF)  // color-mix(in oklab, #fff 5%, transparent)
    // web: bg-white/[0.06], hover:bg-white/[0.06]:hover
    val c0FFFFFFF = Color(0x0FFFFFFF)  // color-mix(in oklab, #fff 6%, transparent)
    // unparsed: color-mix(in oklab, oklch(82.8% 0.189 84.429) 10%, transparent)  (web: bg-amber-400/10)
    // unparsed: color-mix(in srgb, oklch(82.8% 0.189 84.429) 10%, transparent)  (web: bg-amber-400/10)
    // unparsed: oklch(82.8% 0.189 84.429)  (web: text-amber-400)
    // web: [&_.drawer-input]:border-admin-border .drawer-input, bg-admin-border, border-admin-border
    val c267A8A8F = Color(0x267A8A8F)  // rgba(122, 138, 143, 0.15)
    // web: bg-transparent, border-transparent, disabled:hover:bg-transparent:disabled:hover, lg:bg-transparent, md:bg-transparent, md:hover:bg-transparent:hover
    val c00000000 = Color(0x00000000)  // transparent
}

/** Every font size the site renders, in CSS pixels. */
object BookweenFontSize {
    // web: text-[7px]
    val sp7 = 7.sp
    // web: text-[8px]
    val sp8 = 8.sp
    // web: text-[9px]
    val sp9 = 9.sp
    // web: text-[10px]
    val sp10 = 10.sp
    // web: lg:text-[11px], md:text-[11px], text-[11px]
    val sp11 = 11.sp
    // web: md:text-xs, text-[12px], text-xs
    val sp12 = 12.sp
    // web: [&_.drawer-input]:text-[13px] .drawer-input, md:text-[13px], text-[13px], wide:text-[13px]
    val sp13 = 13.sp
    // web: md:text-sm, text-[14px], text-sm
    val sp14 = 14.sp
    // web: lg:text-[15px], md:text-[15px], text-[15px]
    val sp15 = 15.sp
    // web: md:text-base, sm:text-base, text-[16px], text-base
    val sp16 = 16.sp
    // web: lg:text-[17px], md:[&>span:first-child]:text-[17px] > span:first-child, md:text-[17px], text-[17px]
    val sp17 = 17.sp
    // web: md:text-[18px], md:text-lg, text-[18px], text-lg
    val sp18 = 18.sp
    // web: text-[19px]
    val sp19 = 19.sp
    // web: md:text-[20px], md:text-xl, text-[20px], text-xl
    val sp20 = 20.sp
    // web: text-[21px]
    val sp21 = 21.sp
    // web: md:text-[22px], text-[22px]
    val sp22 = 22.sp
    // web: text-[23px]
    val sp23 = 23.sp
    // web: md:text-2xl, text-[24px], text-2xl
    val sp24 = 24.sp
    // web: md:text-[26px]
    val sp26 = 26.sp
    // web: text-[27px]
    val sp27 = 27.sp
    // web: md:text-[28px], text-[28px]
    val sp28 = 28.sp
    // web: text-[29px]
    val sp29 = 29.sp
    // web: lg:text-[30px], md:text-[30px], md:text-3xl, text-[30px], text-3xl
    val sp30 = 30.sp
    // web: md:text-[32px], text-[32px]
    val sp32 = 32.sp
    // web: text-[34px]
    val sp34 = 34.sp
    // web: md:text-[36px], sm:text-4xl, text-[36px]
    val sp36 = 36.sp
    // web: text-[38px]
    val sp38 = 38.sp
    // web: md:text-[40px]
    val sp40 = 40.sp
    // web: md:text-[42px]
    val sp42 = 42.sp
    // web: md:text-[44px]
    val sp44 = 44.sp
    // web: md:text-5xl
    val sp48 = 48.sp
}

/** CSS line-heights. A bare number is a multiplier of the font size; Compose wants an absolute, so multiply. */
object BookweenLineHeight {
    // web: leading-none, md:text-5xl
    const val lh1 = 1f
    // web: sm:text-4xl
    const val lh1_111111 = 1.111111f
    // web: md:leading-[1.14]
    const val lh1_14 = 1.14f
    // web: md:text-3xl, text-3xl
    const val lh1_2 = 1.2f
    // web: leading-[1.25], leading-tight, md:leading-tight
    const val lh1_25 = 1.25f
    // web: md:text-2xl, md:text-xs, text-2xl, text-xs
    const val lh1_333333 = 1.333333f
    // web: leading-[1.35]
    const val lh1_35 = 1.35f
    // web: leading-snug
    const val lh1_375 = 1.375f
    // web: leading-[1.4], md:text-xl, text-xl
    const val lh1_4 = 1.4f
    // web: md:text-sm, text-sm
    const val lh1_428571 = 1.428571f
    // web: leading-[1.45]
    const val lh1_45 = 1.45f
    // web: leading-[1.5], leading-normal, md:leading-normal, md:text-base, sm:text-base, text-base
    const val lh1_5 = 1.5f
    // web: leading-[1.55]
    const val lh1_55 = 1.55f
    // web: md:text-lg, text-lg
    const val lh1_555556 = 1.555556f
    // web: leading-[1.6]
    const val lh1_6 = 1.6f
    // web: md:leading-relaxed
    const val lh1_625 = 1.625f
    // web: leading-[1.75]
    const val lh1_75 = 1.75f
    // web: leading-[1.8], md:leading-[1.8]
    const val lh1_8 = 1.8f
    // web: leading-3
    val lh12 = 12.sp
    // web: leading-[15px]
    val lh15 = 15.sp
    // web: leading-4
    val lh16 = 16.sp
    // web: leading-[17px]
    val lh17 = 17.sp
    // web: leading-[18px]
    val lh18 = 18.sp
    // web: leading-5
    val lh20 = 20.sp
    // web: leading-[21px]
    val lh21 = 21.sp
    // web: leading-[22px], lg:leading-[22px], md:leading-[22px]
    val lh22 = 22.sp
    // web: leading-6, md:leading-6
    val lh24 = 24.sp
    // web: leading-7, md:leading-7, sm:leading-7
    val lh28 = 28.sp
    // web: leading-8
    val lh32 = 32.sp
    // web: md:leading-[34px]
    val lh34 = 34.sp
    // web: leading-9, lg:leading-9
    val lh36 = 36.sp
    // web: md:leading-[56px]
    val lh56 = 56.sp
}

/** em values stay em — they scale with the font size, and flattening them to sp would be wrong at every size but one. */
object BookweenLetterSpacing {
    // web: tracking-[-0.015em]
    val emneg0_015 = -0.015.em
    // web: md:tracking-normal, tracking-normal, wide:tracking-normal
    val em0 = 0.em
    // web: tracking-wide
    val em0_025 = 0.025.em
    // web: lg:tracking-[0.04em], tracking-[0.04em]
    val em0_04 = 0.04.em
    // web: tracking-[0.06em]
    val em0_06 = 0.06.em
    // web: tracking-[0.08em]
    val em0_08 = 0.08.em
    // web: tracking-widest
    val em0_1 = 0.1.em
    // web: tracking-[0.12em]
    val em0_12 = 0.12.em
    // web: tracking-[0.3px]
    val ls0_3 = 0.3.sp
    // web: tracking-[0.4em]
    val em0_4 = 0.4.em
    // web: tracking-[0.45px]
    val ls0_45 = 0.45.sp
    // web: tracking-[0.5px]
    val ls0_5 = 0.5.sp
    // web: tracking-[0.7px]
    val ls0_7 = 0.7.sp
    // web: tracking-[0.8px]
    val ls0_8 = 0.8.sp
    // web: tracking-[1px]
    val ls1 = 1.sp
    // web: tracking-[1.5px]
    val ls1_5 = 1.5.sp
}

/** Weights in use. */
object BookweenFontWeight {
    // web: font-normal
    val w400 = FontWeight(400)
    // web: font-medium, wide:font-medium
    val w500 = FontWeight(500)
    // web: font-semibold, lg:font-semibold, md:font-semibold
    val w600 = FontWeight(600)
    // web: font-bold, md:font-bold
    val w700 = FontWeight(700)
    // web: font-extrabold, md:font-extrabold
    val w800 = FontWeight(800)
}

/** Corner radii in use. Note rounded-xs/sm/xl are Bookween's values, not Tailwind's. */
object BookweenRadius {
    // web: md:rounded-none
    val dp0 = 0.dp
    // web: rounded, rounded-bl, rounded-br
    val dp4 = 4.dp
    // web: rounded-md, rounded-xs
    val dp6 = 6.dp
    // web: [&_.drawer-input]:rounded-lg .drawer-input, rounded-lg, rounded-sm
    val dp8 = 8.dp
    // web: md:rounded-control, rounded-control
    val dp10 = 10.dp
    // web: md:rounded-card, md:rounded-t-card, md:rounded-t-card, rounded-card, rounded-t-card, rounded-t-card, +2 more
    val dp14 = 14.dp
    // web: md:rounded-2xl, rounded-2xl
    val dp16 = 16.dp
    // web: md:rounded-xl, rounded-t-xl, rounded-t-xl, rounded-xl
    val dp20 = 20.dp
    // web: lg:rounded-pill, md:rounded-pill, rounded-pill
    val dp999 = 999.dp
}

/** Padding, margin and gap values in use. */
object BookweenSpacing {
    // web: -mx-6
    val dpneg24 = -24.dp
    // web: -mx-4
    val dpneg16 = -16.dp
    // web: -ml-3, lg:-ml-3
    val dpneg12 = -12.dp
    // web: -ml-2, -mr-2, -mx-2
    val dpneg8 = -8.dp
    // web: -ml-1.5, -mt-1.5
    val dpneg6 = -6.dp
    // web: -ml-1, -mr-1, -mt-1
    val dpneg4 = -4.dp
    // web: lg:sr-only, sr-only
    val dpneg1 = -1.dp
    // web: gap-0, lg:mt-0, lg:mx-0, lg:pb-0, lg:pt-0, lg:px-0, +21 more
    val dp0 = 0.dp
    // web: gap-0.5, gap-y-0.5, mt-0.5, mx-0.5, py-0.5
    val dp2 = 2.dp
    // web: py-[3px]
    val dp3 = 3.dp
    // web: gap-1, gap-y-1, md:pb-1, md:py-1, ml-1, mr-1, +8 more
    val dp4 = 4.dp
    // web: gap-[5px]
    val dp5 = 5.dp
    // web: gap-1.5, md:gap-1.5, md:py-[6px], md:py-1.5, mt-1.5, my-1.5, +3 more
    val dp6 = 6.dp
    // web: [&_.drawer-input]:py-2 .drawer-input, gap-2, gap-x-2, gap-y-2, mb-2, md:gap-2, +11 more
    val dp8 = 8.dp
    // web: gap-[9px], md:px-[9px]
    val dp9 = 9.dp
    // web: gap-2.5, md:gap-2.5, md:px-2.5, md:py-2.5, mt-2.5, pt-2.5, +2 more
    val dp10 = 10.dp
    // web: px-[11px]
    val dp11 = 11.dp
    // web: [&_.drawer-input]:px-3 .drawer-input, gap-3, gap-x-3, gap-y-3, lg:mt-3, mb-3, +17 more
    val dp12 = 12.dp
    // web: pl-[13px]
    val dp13 = 13.dp
    // web: gap-3.5, md:gap-[14px], md:gap-3.5, md:p-3.5, md:px-3.5, mt-[14px], +5 more
    val dp14 = 14.dp
    // web: gap-4, gap-x-4, lg:gap-4, mb-4, md:gap-4, md:gap-x-4, +17 more
    val dp16 = 16.dp
    // web: gap-[18px], lg:gap-[18px], md:gap-[18px], md:mr-[18px], md:p-[18px], md:pl-[18px], +3 more
    val dp18 = 18.dp
    // web: gap-5, gap-x-5, gap-y-5, lg:gap-5, lg:px-5, mb-5, +17 more
    val dp20 = 20.dp
    // web: gap-6, lg:pt-6, md:gap-6, md:mt-6, md:mx-6, md:p-6, +12 more
    val dp24 = 24.dp
    // web: lg:px-7, md:py-7, mt-7, pb-7, pl-7, pt-7, +2 more
    val dp28 = 28.dp
    // web: md:mt-[30px], wide:p-[30px]
    val dp30 = 30.dp
    // web: gap-8, gap-x-8, lg:mt-8, md:mb-8, md:mt-8, md:p-8, +11 more
    val dp32 = 32.dp
    // web: pl-[34px]
    val dp34 = 34.dp
    // web: md:mt-9, md:pt-9, pb-9, pl-9, pt-9
    val dp36 = 36.dp
    // web: gap-10, gap-x-10, lg:px-10, md:gap-x-10, md:mt-10, md:p-10, +12 more
    val dp40 = 40.dp
    // web: pl-[42px]
    val dp42 = 42.dp
    // web: md:mt-12, md:pb-12, md:pt-12, md:py-12, mt-12, pr-12, +3 more
    val dp48 = 48.dp
    // web: lg:mt-[52px], lg:py-[52px]
    val dp52 = 52.dp
    // web: md:ml-14, md:py-14, mt-14, py-14, sm:py-14
    val dp56 = 56.dp
    // web: lg:mt-[60px], md:gap-[60px]
    val dp60 = 60.dp
    // web: lg:py-16, md:pb-16, md:py-16, pb-16, pt-16, py-16
    val dp64 = 64.dp
    // web: md:pb-20, pb-20
    val dp80 = 80.dp
    // web: lg:py-24, md:pt-24, pb-24, pt-24, py-24
    val dp96 = 96.dp
    // web: pb-28
    val dp112 = 112.dp
}

/** Width and height values in use. */
object BookweenSize {
    // web: max-w-0, md:min-h-0, md:min-w-0, min-h-0, min-w-0, size-0, +1 more
    val dp0 = 0.dp
    // web: h-px, lg:sr-only, lg:sr-only, sr-only, sr-only, w-px
    val dp1 = 1.dp
    // web: h-0.5
    val dp2 = 2.dp
    // web: w-[3px]
    val dp3 = 3.dp
    // web: h-1, size-1, size-1
    val dp4 = 4.dp
    // web: h-1.5, size-1.5, size-1.5, w-1.5
    val dp6 = 6.dp
    // web: md:size-[7px], md:size-[7px], size-[7px], size-[7px]
    val dp7 = 7.dp
    // web: md:size-2, md:size-2, size-2, size-2, w-2
    val dp8 = 8.dp
    // web: h-2.5, size-2.5, size-2.5, w-2.5
    val dp10 = 10.dp
    // web: size-[11px], size-[11px]
    val dp11 = 11.dp
    // web: h-3, size-[12px], size-[12px], size-3, size-3
    val dp12 = 12.dp
    // web: h-3.5, size-3.5, size-3.5
    val dp14 = 14.dp
    // web: h-4, md:size-4, md:size-4, min-w-4, size-4, size-4, +1 more
    val dp16 = 16.dp
    // web: md:[&>svg]:size-[18px] > svg, md:[&>svg]:size-[18px] > svg, md:size-[18px], md:size-[18px], size-[18px], size-[18px]
    val dp18 = 18.dp
    // web: size-[19px], size-[19px]
    val dp19 = 19.dp
    // web: [&>svg]:size-5 > svg, [&>svg]:size-5 > svg, h-5, md:size-5, md:size-5, size-5, +1 more
    val dp20 = 20.dp
    // web: h-[21px], size-[21px], size-[21px]
    val dp21 = 21.dp
    // web: size-[22px], size-[22px]
    val dp22 = 22.dp
    // web: h-[23px]
    val dp23 = 23.dp
    // web: h-6, md:h-6, size-6, size-6, w-6
    val dp24 = 24.dp
    // web: h-7, md:size-7, md:size-7, size-7, size-7, w-7
    val dp28 = 28.dp
    // web: h-[29px]
    val dp29 = 29.dp
    // web: h-[30px], size-[30px], size-[30px]
    val dp30 = 30.dp
    // web: h-8, md:h-8, size-8, size-8, w-8
    val dp32 = 32.dp
    // web: md:size-[34px], md:size-[34px]
    val dp34 = 34.dp
    // web: h-9, lg:h-9, md:h-9, md:size-9, md:size-9, size-9, +2 more
    val dp36 = 36.dp
    // web: h-[37px]
    val dp37 = 37.dp
    // web: h-[38px], min-h-[38px]
    val dp38 = 38.dp
    // web: h-[39px], w-[39px]
    val dp39 = 39.dp
    // web: h-10, min-h-10, size-10, size-10, w-10
    val dp40 = 40.dp
    // web: h-[42px], md:h-[42px], md:size-[42px], md:size-[42px], size-[42px], size-[42px]
    val dp42 = 42.dp
    // web: h-11, lg:size-11, lg:size-11, md:h-11, md:size-11, md:size-11, +4 more
    val dp44 = 44.dp
    // web: md:[&>span:first-child]:size-[46px] > span:first-child, md:[&>span:first-child]:size-[46px] > span:first-child, md:h-[46px], md:min-h-[46px], md:size-[46px], md:size-[46px]
    val dp46 = 46.dp
    // web: h-12, lg:w-12, md:h-12, md:size-12, md:size-12, min-h-12, +3 more
    val dp48 = 48.dp
    // web: h-[52px], lg:h-[52px], lg:w-[52px], min-h-[52px], size-[52px], size-[52px], +1 more
    val dp52 = 52.dp
    // web: h-14, md:h-[56px], min-h-14, size-14, size-14, w-14, +1 more
    val dp56 = 56.dp
    // web: w-[58px]
    val dp58 = 58.dp
    // web: h-[60px], md:h-[60px], w-[60px]
    val dp60 = 60.dp
    // web: md:h-[62px]
    val dp62 = 62.dp
    // web: h-16, md:size-16, md:size-16, size-16, size-16, w-[64px]
    val dp64 = 64.dp
    // web: h-[66px]
    val dp66 = 66.dp
    // web: h-[72px], size-[72px], size-[72px], w-[72px]
    val dp72 = 72.dp
    // web: h-[76px], md:h-[76px], w-[76px]
    val dp76 = 76.dp
    // web: md:h-[78px]
    val dp78 = 78.dp
    // web: md:h-nav, size-20, size-20, w-[80px], w-20
    val dp80 = 80.dp
    // web: md:h-[82px]
    val dp82 = 82.dp
    // web: h-[84px], w-[84px]
    val dp84 = 84.dp
    // web: w-[86px]
    val dp86 = 86.dp
    // web: size-[88px], size-[88px]
    val dp88 = 88.dp
    // web: h-[90px], w-[90px]
    val dp90 = 90.dp
    // web: md:w-[92px]
    val dp92 = 92.dp
    // web: h-24, w-24
    val dp96 = 96.dp
    // web: w-[100px]
    val dp100 = 100.dp
    // web: md:size-[104px], md:size-[104px], w-[104px]
    val dp104 = 104.dp
    // web: md:min-h-[108px]
    val dp108 = 108.dp
    // web: md:w-[110px], w-[110px]
    val dp110 = 110.dp
    // web: md:h-28, w-28
    val dp112 = 112.dp
    // web: md:size-[120px], md:size-[120px], w-[120px]
    val dp120 = 120.dp
    // web: md:w-[127px]
    val dp127 = 127.dp
    // web: h-32, w-32
    val dp128 = 128.dp
    // web: w-[130px]
    val dp130 = 130.dp
    // web: w-[140px]
    val dp140 = 140.dp
    // web: md:w-[141px]
    val dp141 = 141.dp
    // web: w-36
    val dp144 = 144.dp
    // web: max-w-[145px]
    val dp145 = 145.dp
    // web: w-[150px]
    val dp150 = 150.dp
    // web: h-40, md:size-40, md:size-40, w-[160px], w-40
    val dp160 = 160.dp
    // web: w-[170px]
    val dp170 = 170.dp
    // web: h-[180px], w-[180px]
    val dp180 = 180.dp
    // web: w-[190px]
    val dp190 = 190.dp
    // web: w-48
    val dp192 = 192.dp
    // web: w-[200px]
    val dp200 = 200.dp
    // web: w-52
    val dp208 = 208.dp
    // web: max-w-[220px], min-w-[220px]
    val dp220 = 220.dp
    // web: lg:h-56, w-56
    val dp224 = 224.dp
    // web: md:min-h-[230px], w-[230px]
    val dp230 = 230.dp
    // web: md:w-[240px], min-h-[240px], size-[240px], size-[240px], w-[240px], w-60
    val dp240 = 240.dp
    // web: w-[252px]
    val dp252 = 252.dp
    // web: lg:h-64, max-h-64, w-64
    val dp256 = 256.dp
    // web: max-w-[260px], md:max-w-[260px], md:w-[260px], w-[260px]
    val dp260 = 260.dp
    // web: max-w-[270px]
    val dp270 = 270.dp
    // web: max-w-[280px], md:w-[280px]
    val dp280 = 280.dp
    // web: max-h-72
    val dp288 = 288.dp
    // web: max-w-[290px]
    val dp290 = 290.dp
    // web: w-[300px]
    val dp300 = 300.dp
    // web: max-w-[303px]
    val dp303 = 303.dp
    // web: lg:w-80, max-w-[320px], md:max-w-[320px], sm:w-[320px]
    val dp320 = 320.dp
    // web: max-w-[327px]
    val dp327 = 327.dp
    // web: md:w-[330px]
    val dp330 = 330.dp
    // web: max-w-[340px], md:w-[340px]
    val dp340 = 340.dp
    // web: md:max-w-[343px]
    val dp343 = 343.dp
    // web: md:w-[360px], min-h-[360px]
    val dp360 = 360.dp
    // web: min-h-[363px]
    val dp363 = 363.dp
    // web: max-w-[380px], md:w-[380px]
    val dp380 = 380.dp
    // web: lg:w-96, max-w-sm
    val dp384 = 384.dp
    // web: max-w-[400px], md:max-w-[400px], md:w-[400px], xl:w-[400px]
    val dp400 = 400.dp
    // web: max-w-[420px], md:w-[420px], w-[420px]
    val dp420 = 420.dp
    // web: md:max-w-[440px], xl:w-[440px]
    val dp440 = 440.dp
    // web: max-w-md
    val dp448 = 448.dp
    // web: md:w-[480px]
    val dp480 = 480.dp
    // web: sm:max-w-[496px]
    val dp496 = 496.dp
    // web: md:w-[500px]
    val dp500 = 500.dp
    // web: max-w-[520px], md:h-[520px], md:max-w-[520px]
    val dp520 = 520.dp
    // web: md:w-[540px]
    val dp540 = 540.dp
    // web: lg:max-w-[556px]
    val dp556 = 556.dp
    // web: max-w-[560px], md:h-[560px], md:max-w-[560px]
    val dp560 = 560.dp
    // web: min-h-[570px]
    val dp570 = 570.dp
    // web: max-w-xl
    val dp576 = 576.dp
    // web: md:max-w-[600px]
    val dp600 = 600.dp
    // web: md:w-[620px]
    val dp620 = 620.dp
    // web: container, max-w-[640px], md:max-w-[640px], min-w-[640px]
    val dp640 = 640.dp
    // web: sm:max-w-[656px]
    val dp656 = 656.dp
    // web: md:max-w-[680px], md:max-w-[var(--size-article-content)]
    val dp680 = 680.dp
    // web: md:max-w-[700px]
    val dp700 = 700.dp
    // web: max-w-[720px], md:max-w-[720px], min-w-[720px]
    val dp720 = 720.dp
    // web: max-w-[760px], md:max-w-[760px], min-w-[760px]
    val dp760 = 760.dp
    // web: lg:max-w-[764px]
    val dp764 = 764.dp
    // web: container
    val dp768 = 768.dp
    // web: max-w-[800px], md:max-w-[800px]
    val dp800 = 800.dp
    // web: min-w-[820px]
    val dp820 = 820.dp
    // web: md:max-w-[848px]
    val dp848 = 848.dp
    // web: max-w-[860px]
    val dp860 = 860.dp
    // web: lg:max-w-[884px]
    val dp884 = 884.dp
    // web: max-w-[900px], min-w-[900px]
    val dp900 = 900.dp
    // web: md:max-w-[948px]
    val dp948 = 948.dp
    // web: min-w-[1020px]
    val dp1020 = 1020.dp
    // web: container
    val dp1024 = 1024.dp
    // web: md:max-w-[1048px]
    val dp1048 = 1048.dp
    // web: max-w-[1080px]
    val dp1080 = 1080.dp
    // web: max-w-[1120px]
    val dp1120 = 1120.dp
    // web: md:max-w-[1148px]
    val dp1148 = 1148.dp
    // web: md:max-w-[1200px]
    val dp1200 = 1200.dp
    // web: md:max-w-[1248px]
    val dp1248 = 1248.dp
    // web: container
    val dp1280 = 1280.dp
    // web: container
    val dp1440 = 1440.dp
    // web: container
    val dp1536 = 1536.dp
    // web: max-w-[1640px]
    val dp1640 = 1640.dp
    // web: wide:max-w-[1664px]
    val dp1664 = 1664.dp
}

/** Offsets used for absolute positioning. */
object BookweenPosition {
    // web: -right-12
    val dpneg48 = -48.dp
    // web: -left-10
    val dpneg40 = -40.dp
    // web: -bottom-4
    val dpneg16 = -16.dp
    // web: -top-2
    val dpneg8 = -8.dp
    // web: -left-1.5, -top-1.5
    val dpneg6 = -6.dp
    // web: -right-1, -top-1
    val dpneg4 = -4.dp
    // web: -bottom-0.5, -right-0.5
    val dpneg2 = -2.dp
    // web: bottom-0, inset-0, left-0, md:inset-0, md:right-0, right-0, +3 more
    val dp0 = 0.dp
    // web: left-0.5, top-0.5
    val dp2 = 2.dp
    // web: bottom-[6px], right-[6px], right-1.5, top-1.5
    val dp6 = 6.dp
    // web: bottom-2, left-2, right-2, top-2
    val dp8 = 8.dp
    // web: left-3, md:bottom-3, md:left-3, right-3, top-3
    val dp12 = 12.dp
    // web: left-[14px], left-3.5, right-[14px], right-3.5
    val dp14 = 14.dp
    // web: bottom-4, left-4, right-4, top-4
    val dp16 = 16.dp
    // web: bottom-6, right-6
    val dp24 = 24.dp
    // web: md:right-7
    val dp28 = 28.dp
    // web: wide:top-8
    val dp32 = 32.dp
    // web: md:right-10, top-10
    val dp40 = 40.dp
    // web: top-12
    val dp48 = 48.dp
    // web: lg:bottom-16
    val dp64 = 64.dp
    // web: top-[72px]
    val dp72 = 72.dp
    // web: bottom-nav, lg:left-20, lg:right-20, top-nav
    val dp80 = 80.dp
    // web: md:top-[92px]
    val dp92 = 92.dp
    // web: lg:left-24, lg:right-24, lg:top-24
    val dp96 = 96.dp
    // web: min-[1180px]:top-[104px]
    val dp104 = 104.dp
}

/** Percentages of the parent. Not dp — use fillMaxWidth(f) / fillMaxHeight(f), or a fraction of a measured parent. */
object BookweenFraction {
    // web: left-1/2, md:left-1/2, md:top-1/2, top-1/2
    const val pct50 = 0.5f  // 50%
    // web: w-[54%]
    const val pct54 = 0.54f  // 54%
    // web: w-[55%]
    const val pct55 = 0.55f  // 55%
    // web: w-[58%]
    const val pct58 = 0.58f  // 58%
    // web: w-[60%]
    const val pct60 = 0.6f  // 60%
    // web: size-[62%], size-[62%], w-[62%]
    const val pct62 = 0.62f  // 62%
    // web: size-[70%], size-[70%], w-[70%]
    const val pct70 = 0.7f  // 70%
    // web: w-[72%]
    const val pct72 = 0.72f  // 72%
    // web: max-w-[75%]
    const val pct75 = 0.75f  // 75%
    // web: w-[76%]
    const val pct76 = 0.76f  // 76%
    // web: [&_.drawer-input]:w-full .drawer-input, container, h-full, max-w-full, md:w-full, min-h-full, +5 more
    const val pct100 = 1f  // 100%
}

/** Border widths in use. */
object BookweenBorderWidth {
    // web: border-0, border-b-0, last:border-0:last-child, last:border-b-0:last-child, lg:sr-only, md:border-0, +3 more
    val dp0 = 0.dp
    // web: [&_.drawer-input]:border .drawer-input, border, border-b, border-r, border-t, md:border, +5 more
    val dp1 = 1.dp
    // web: border-[1.5px], border-l-[1.5px]
    val dp1_5 = 1.5.dp
    // web: border-2, border-l-2, md:border-l-2
    val dp2 = 2.dp
    // web: border-l-[3px]
    val dp3 = 3.dp
    // web: border-b-8
    val dp8 = 8.dp
}

/** Opacity values in use. */
object BookweenOpacity {
    // web: sm:opacity-0
    const val pct0 = 0f
    // web: lg:opacity-[0.035]
    const val o0_035 = 0.035f
    // web: lg:opacity-[0.04]
    const val o0_04 = 0.04f
    // web: opacity-[0.05]
    const val o0_05 = 0.05f
    // web: opacity-[0.06]
    const val o0_06 = 0.06f
    // web: disabled:opacity-30:disabled
    const val pct30 = 0.3f
    // web: disabled:opacity-40:disabled
    const val pct40 = 0.4f
    // web: disabled:opacity-45:disabled
    const val pct45 = 0.45f
    // web: disabled:opacity-50:disabled, opacity-50
    const val pct50 = 0.5f
    // web: disabled:opacity-60:disabled, opacity-60
    const val pct60 = 0.6f
    // web: active:opacity-70:active
    const val pct70 = 0.7f
    // web: hover:opacity-80:hover, md:hover:opacity-80:hover
    const val pct80 = 0.8f
    // web: hover:opacity-90:hover
    const val pct90 = 0.9f
    // web: hover:opacity-95:hover
    const val pct95 = 0.95f
    // web: opacity-100, sm:group-hover/comment:opacity-100:is(:where(.group/comment):hover *)
    const val pct100 = 1f
}

/** Stacking order. Compose has no z-index; these map to draw order and zIndex(). */
object BookweenZIndex {
    // web: z-10
    const val z10 = 10f
    // web: wide:z-20, z-20
    const val z20 = 20f
    // web: z-30
    const val z30 = 30f
    // web: z-40, z-nav
    const val z40 = 40f
    // web: z-50
    const val z50 = 50f
    // web: z-[60], z-overlay
    const val z60 = 60f
    // web: z-[80]
    const val z80 = 80f
    // web: z-[90]
    const val z90 = 90f
    // web: z-[100]
    const val z100 = 100f
    // web: z-[110]
    const val z110 = 110f
    // web: md:z-[120]
    const val z120 = 120f
    // web: z-[130]
    const val z130 = 130f
    // web: z-[200]
    const val z200 = 200f
    // web: z-[220]
    const val z220 = 220f
    // web: z-[230]
    const val z230 = 230f
    // web: z-[240]
    const val z240 = 240f
}

/** Transition durations, in milliseconds. */
object BookweenDuration {
    // web: sm:transition-opacity, transition, transition-all, transition-colors, transition-opacity, transition-transform
    const val ms150 = 150
    // web: duration-200
    const val ms200 = 200
    // web: duration-400
    const val ms400 = 400
}

/** Timing functions in use. */
object BookweenEasing {
    // web: ease-out
    val easeOut: Easing = CubicBezierEasing(0f, 0f, 0.2f, 1f)  // cubic-bezier(0, 0, 0.2, 1)
    // web: sm:transition-opacity, transition, transition-all, transition-colors, transition-opacity, transition-transform
    val smTransitionOpacity: Easing = CubicBezierEasing(0.4f, 0f, 0.2f, 1f)  // cubic-bezier(0.4, 0, 0.2, 1)
}

/**
 * CSS box-shadows, transcribed rather than converted.
 *
 * Compose has no equivalent primitive: Modifier.shadow takes an elevation and
 * derives its own ambient and spot shadows from the light source, so a CSS
 * offset/blur/colour triple has no exact counterpart. These are recorded so a
 * developer can match them deliberately — do not pretend an elevation is the
 * same shadow.
 */
object BookweenShadow {
    // 0 -10px 24px rgb(0 0 0/0.2)
    //   web: shadow-[0_-10px_24px_rgb(0_0_0/0.2)]
    // 0 -10px 28px rgb(0 0 0/0.35)
    //   web: shadow-[0_-10px_28px_rgb(0_0_0/0.35)]
    // 0 -12px 32px rgb(0 0 0/0.35)
    //   web: shadow-[0_-12px_32px_rgb(0_0_0/0.35)]
    // 0 -12px 32px rgb(0 0 0/0.5)
    //   web: shadow-[0_-12px_32px_rgb(0_0_0/0.5)]
    // 0 -1px 4px rgb(0 0 0/0.2)
    //   web: shadow-[0_-1px_4px_rgb(0_0_0/0.2)]
    // 0 -1px 6px rgb(0 0 0/0.35)
    //   web: shadow-[0_-1px_6px_rgb(0_0_0/0.35)]
    // 0 10px 12px rgba(15,107,87,0.2)
    //   web: shadow-[0_10px_12px_rgba(15,107,87,0.2)]
    // 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)
    //   web: shadow-lg
    // 0 10px 28px -10px rgb(0 0 0/0.25)
    //   web: shadow-[0_10px_28px_-10px_rgb(0_0_0/0.25)]
    // 0 10px 28px rgb(0 0 0/0.35)
    //   web: shadow-[0_10px_28px_rgb(0_0_0/0.35)]
    // 0 12px 12px rgb(0 0 0/0.4)
    //   web: shadow-[0_12px_12px_rgb(0_0_0/0.4)]
    // 0 12px 24px rgb(0 0 0/0.45)
    //   web: shadow-[0_12px_24px_rgb(0_0_0/0.45)]
    // 0 12px 32px rgb(0 0 0/0.4)
    //   web: shadow-[0_12px_32px_rgb(0_0_0/0.4)]
    // 0 12px 36px rgb(0 0 0/0.5)
    //   web: md:shadow-[0_12px_36px_rgb(0_0_0/0.5)]
    // 0 18px 40px -12px rgba(0,0,0,0.4)
    //   web: shadow-[0_18px_40px_-12px_rgba(0,0,0,0.4)]
    // 0 18px 40px rgb(0 0 0 / 0.18)
    //   web: shadow-card
    // 0 1px 2px rgb(0 0 0/0.4)
    //   web: shadow-[0_1px_2px_rgb(0_0_0/0.4)]
    // 0 1px 4px rgb(0 0 0/0.3)
    //   web: shadow-[0_1px_4px_rgb(0_0_0/0.3)]
    // 0 4px 24px rgb(0 0 0/0.5)
    //   web: shadow-[0_4px_24px_rgb(0_0_0/0.5)]
    // 0 8px 12px rgb(0 0 0/0.5)
    //   web: shadow-[0_8px_12px_rgb(0_0_0/0.5)]
    // 0 8px 32px rgb(0 0 0/0.5)
    //   web: shadow-[0_8px_32px_rgb(0_0_0/0.5)]
}

/**
 * The four Google faces the site loads. Bundle these exact families in the
 * app — a system substitute changes the metrics, and Bengali is where that
 * shows first: layout.tsx records a Bengali title rendering many times its
 * declared size once the stack fell through to a system fallback.
 */
object BookweenFont {
    // Inter — css var --font-inter, subsets ["latin"], display swap (next/font's default)
    //   weights: variable (next/font requests the full variable range when no weight is given)
    const val inter = "Inter"
    // Noto Sans Bengali — css var --font-bengali, subsets ["bengali"], display swap (next/font's default)
    //   weights: variable (next/font requests the full variable range when no weight is given)
    const val notoSansBengali = "Noto Sans Bengali"
    // Noto Serif Bengali — css var --font-bengali-serif, subsets ["bengali"], display swap
    //   weights: variable (next/font requests the full variable range when no weight is given)
    const val notoSerifBengali = "Noto Serif Bengali"
    // Source Serif 4 — css var --font-source-serif, subsets ["latin"], display swap
    //   weights: variable (next/font requests the full variable range when no weight is given)
    const val sourceSerif = "Source Serif 4"
    // --font-sans stack : var(--font-inter), var(--font-bengali)
    // --font-serif stack: var(--font-source-serif), var(--font-bengali-serif), Georgia, "Times New Roman", serif
}

/**
 * The article reading styles — .prose-editor in globals.css.
 *
 * This is the one place in the product where the type is the product, so it
 * is transcribed rule by rule rather than reduced to a scale. Line heights
 * are CSS multipliers: Compose's lineHeight is absolute, so multiply by the
 * font size, and set LineHeightStyle(trim = None, alignment = Center) or the
 * first and last lines will sit tighter than they do in a browser.
 */
object BookweenProse {
    // .prose-editor
    //   caret-color: #0f6b57
    // .prose-editor p
    //   margin-bottom: 26px
    val proseP = ProseStyle(marginBottom = 26.dp)
    // .prose-editor h1
    //   font-size: 30px
    //   font-weight: 700
    //   line-height: 1.25
    //   letter-spacing: -0.01em
    //   color: #edeee9
    //   margin-top: 44px
    //   margin-bottom: 16px
    val proseH1 = ProseStyle(fontSize = 30.sp, lineHeightRatio = 1.25f, fontWeight = FontWeight(700), letterSpacing = -0.01.em, marginTop = 44.dp, marginBottom = 16.dp)
    // .prose-editor h2
    //   font-size: 24px
    //   font-weight: 700
    //   line-height: 1.3
    //   letter-spacing: -0.01em
    //   color: #edeee9
    //   margin-top: 40px
    //   margin-bottom: 14px
    val proseH2 = ProseStyle(fontSize = 24.sp, lineHeightRatio = 1.3f, fontWeight = FontWeight(700), letterSpacing = -0.01.em, marginTop = 40.dp, marginBottom = 14.dp)
    // .prose-editor h3
    //   font-size: 20px
    //   font-weight: 700
    //   line-height: 1.35
    //   color: #edeee9
    //   margin-top: 32px
    //   margin-bottom: 12px
    val proseH3 = ProseStyle(fontSize = 20.sp, lineHeightRatio = 1.35f, fontWeight = FontWeight(700), marginTop = 32.dp, marginBottom = 12.dp)
    // .prose-editor h1:first-child, .prose-editor h2:first-child, .prose-editor h3:first-child
    //   margin-top: 0
    // .prose-editor blockquote
    //   border-left: 3px solid #1eb897
    //   padding-left: 20px
    //   margin: 32px 0
    //   color: #edeee9
    // .prose-editor pre
    //   background: #1c1c1c
    //   padding: 16px
    //   border-radius: 10px
    //   font-family: ui-monospace, monospace
    //   font-size: 14px
    //   overflow-x: auto
    val prosePre = ProseStyle(fontSize = 14.sp)
    // .prose-editor code
    //   background: #1c1c1c
    //   padding: 2px 6px
    //   border-radius: 6px
    //   font-family: ui-monospace, monospace
    // .prose-editor pre code
    //   background: none
    //   padding: 0
    // .prose-editor img
    //   max-width: 100%
    //   border-radius: 14px
    //   margin: 32px 0
    // .prose-editor a
    //   color: #1eb897
    //   text-decoration: underline
    //   text-underline-offset: 3px
    //   text-decoration-thickness: 1px
    // .prose-editor a:hover
    //   text-decoration-thickness: 2px
    // .prose-editor ul, .prose-editor ol
    //   margin-bottom: 26px
    //   padding-left: 26px
    val proseUlProseEditorOl = ProseStyle(marginBottom = 26.dp)
    // .prose-editor li
    //   margin-bottom: 8px
    val proseLi = ProseStyle(marginBottom = 8.dp)
    // .prose-editor ul
    //   list-style: disc
    // .prose-editor ol
    //   list-style: decimal
}

/** A transcript of one CSS rule. lineHeightRatio is a multiplier, not a size. */
data class ProseStyle(
    val fontSize: TextUnit? = null,
    val lineHeight: TextUnit? = null,
    val lineHeightRatio: Float? = null,
    val fontWeight: FontWeight? = null,
    val letterSpacing: TextUnit? = null,
    val marginTop: androidx.compose.ui.unit.Dp? = null,
    val marginBottom: androidx.compose.ui.unit.Dp? = null,
)

/** Breakpoints. `wide` is Bookween's own, added for the editor's sidebar. */
object BookweenBreakpoint {
    val wide = 1440.dp  // 90rem
}

// ── Values that depend on the layout, and cannot be constants ──────────
//
// Each of these is resolved by the browser against something only the
// running layout knows. The platform equivalent is named beside it.
//
//   top: calc(100% + 10px)
//     web: md:top-[calc(100%+10px)], top-[calc(100%+10px)]
//     android: measure the parent — fillMaxHeight/Width minus the fixed part
//
//   top: calc(100% + 14px)
//     web: md:top-[calc(100%+14px)]
//     android: measure the parent — fillMaxHeight/Width minus the fixed part
//
//   top: calc(100% + 6px)
//     web: top-[calc(100%+6px)]
//     android: measure the parent — fillMaxHeight/Width minus the fixed part
//
//   bottom: calc(34px + env(safe-area-inset-bottom))
//     web: bottom-[calc(34px+env(safe-area-inset-bottom))]
//     android: WindowInsets.systemBars / navigationBars, not a constant
//
//   border-radius: calc(infinity * 1px)
//     web: rounded-full
//     android: CircleShape (a fully rounded end, not a large radius)
//
//   max-height: calc(100dvh - 16px)
//     web: max-h-[calc(100dvh-16px)]
//     android: measure the parent — fillMaxHeight/Width minus the fixed part
//
//   max-height: calc(100vh - 128px)
//     web: min-[1180px]:max-h-[calc(100vh-128px)]
//     android: measure the parent — fillMaxHeight/Width minus the fixed part
//
//   height: calc(100vh - 80px)
//     web: h-[calc(100vh-var(--size-nav-height))], md:h-[calc(100vh-var(--size-nav-height))]
//     android: measure the parent — fillMaxHeight/Width minus the fixed part
//
//   max-width: calc(100vw - 2.5rem)
//     web: max-w-[calc(100vw-2.5rem)]
//     android: measure the parent — fillMaxHeight/Width minus the fixed part
//
//   max-width: calc(100vw - 2rem)
//     web: md:max-w-[calc(100vw-2rem)]
//     android: measure the parent — fillMaxHeight/Width minus the fixed part
//
//   max-width: calc(100vw - 4rem)
//     web: max-w-[calc(100vw-4rem)], md:max-w-[calc(100vw-4rem)]
//     android: measure the parent — fillMaxHeight/Width minus the fixed part
//
//   max-height: min(520px, calc(100dvh - 80px - 20px))
//     web: md:max-h-[min(520px,calc(100dvh-var(--size-nav-height)-20px))]
//     android: measure the parent — fillMaxHeight/Width minus the fixed part
//
//   padding-bottom: calc(10px + env(safe-area-inset-bottom))
//     web: pb-[calc(10px+env(safe-area-inset-bottom))]
//     android: WindowInsets.systemBars / navigationBars, not a constant
//
//   padding-bottom: calc(12px + env(safe-area-inset-bottom))
//     web: pb-[calc(12px+env(safe-area-inset-bottom))]
//     android: WindowInsets.systemBars / navigationBars, not a constant
//
//   padding-bottom: calc(24px + env(safe-area-inset-bottom))
//     web: pb-[calc(24px+env(safe-area-inset-bottom))]
//     android: WindowInsets.systemBars / navigationBars, not a constant
//
//   margin-inline: calc(50% - 50vw)
//     web: [margin-inline:calc(50%_-_50vw)]
//
//   padding-bottom: calc(58px + env(safe-area-inset-bottom))
//     web: pb-[calc(58px+env(safe-area-inset-bottom))]
//     android: WindowInsets.systemBars / navigationBars, not a constant
//
