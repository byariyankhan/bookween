// GENERATED FILE — DO NOT EDIT BY HAND.
//
// Read out of the web app and compiled by Tailwind 4.3.3, the same
// compiler the production build uses, so these are the numbers the website
// renders rather than numbers someone read off a screen.
//
//   source stylesheet : apps/web/src/app/globals.css
//   fonts declared in : apps/web/src/app/layout.tsx
//   root font size    : 16px (rem converted at this rate)
//
// Regenerate with:  node packages/design-tokens/bin/generate.mjs
// Verify in CI with: node packages/design-tokens/bin/generate.mjs --check

import SwiftUI



/// The named palette, straight from :root in globals.css.
public enum BookweenPalette {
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
    public static let canvas = Color(.sRGB, red: 0.058824, green: 0.058824, blue: 0.058824, opacity: 1)  // #0f0f0f
    public static let chrome = Color(.sRGB, red: 0.086275, green: 0.086275, blue: 0.086275, opacity: 1)  // #161616
    public static let surface = Color(.sRGB, red: 0.109804, green: 0.109804, blue: 0.109804, opacity: 1)  // #1c1c1c
    public static let surfaceHover = Color(.sRGB, red: 0.137255, green: 0.137255, blue: 0.137255, opacity: 1)  // #232323
    // Menus, popups, modals — the rung above a card.
    public static let raised = Color(.sRGB, red: 0.152941, green: 0.152941, blue: 0.152941, opacity: 1)  // #272727
    public static let brandPanel = Color(.sRGB, red: 0.086275, green: 0.086275, blue: 0.086275, opacity: 1)  // #161616
    public static let input = Color(.sRGB, red: 0.07451, green: 0.07451, blue: 0.07451, opacity: 1)  // #131313
    public static let popup = Color(.sRGB, red: 0.152941, green: 0.152941, blue: 0.152941, opacity: 1)  // #272727
    public static let messageInput = Color(.sRGB, red: 0.07451, green: 0.07451, blue: 0.07451, opacity: 1)  // #131313
    public static let border = Color(.sRGB, red: 0.188235, green: 0.188235, blue: 0.188235, opacity: 1)  // #303030
    // For a divider that has to carry real weight (a table rule, a focused
    // field) rather than whisper.
    public static let borderStrong = Color(.sRGB, red: 0.247059, green: 0.247059, blue: 0.247059, opacity: 1)  // #3f3f3f
    // The post card's surface. Same value as --color-surface today and named
    // separately on purpose: they are different roles, and a later retheme
    // has to be able to move one without dragging the other with it.
    public static let card = Color(.sRGB, red: 0.109804, green: 0.109804, blue: 0.109804, opacity: 1)  // #1c1c1c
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
    public static let bone = Color(.sRGB, red: 0.152941, green: 0.152941, blue: 0.152941, opacity: 1)  // #272727
    public static let boneSheen = Color(.sRGB, red: 0.188235, green: 0.188235, blue: 0.188235, opacity: 1)  // #303030
    public static let boneStrong = Color(.sRGB, red: 0.247059, green: 0.247059, blue: 0.247059, opacity: 1)  // #3f3f3f
    // The one real value: the bright bone's highlight sits ABOVE the ladder's
    // top rung, so there is nothing to alias — one step past border-strong,
    // the same spacing the pair above it uses. Deliberately not in the @theme
    // block; nothing needs a bg-bone-* utility, it is only ever read by the
    // two classes at the bottom of this file.
    public static let boneStrongSheen = Color(.sRGB, red: 0.282353, green: 0.282353, blue: 0.282353, opacity: 1)  // #484848
    public static let text = Color(.sRGB, red: 0.929412, green: 0.933333, blue: 0.913725, opacity: 1)  // #edeee9
    // The auth frames express secondary text as white at 68% and 50% over the
    // canvas. Flattened to solid tokens here: a token can be reasoned about
    // and reused, and alpha over an unknown parent surface is not the same
    // colour twice.
    public static let textSecondary = Color(.sRGB, red: 0.690196, green: 0.690196, blue: 0.713725, opacity: 1)  // #b0b0b6
    public static let textMuted = Color(.sRGB, red: 0.588235, green: 0.588235, blue: 0.623529, opacity: 1)  // #96969f
    // ~2.9:1 on canvas — for a mark or a rule, NEVER for text a reader has to
    // read.
    public static let textFaint = Color(.sRGB, red: 0.439216, green: 0.439216, blue: 0.478431, opacity: 1)  // #70707a
    // Running prose — an article's own text. L* 92, near-white, 14.8:1 on the
    // canvas: what the eye reads as crisp. It sits one hair under
    // --color-text so a heading still leads, and the difference between them
    // is carried by size and weight, the way print does it.
    public static let body = Color(.sRGB, red: 0.909804, green: 0.909804, blue: 0.92549, opacity: 1)  // #e8e8ec
    // The fill. Unchanged: this is the founder's brand green, and white on it
    // measures 5.5:1. It is a FILL colour and nothing else.
    public static let accent = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 1)  // #0f6b57
    public static let accentHover = Color(.sRGB, red: 0.082353, green: 0.505882, blue: 0.415686, opacity: 1)  // #15816a
    public static let accentContrast = Color(.sRGB, red: 0.929412, green: 0.933333, blue: 0.913725, opacity: 1)  // #edeee9
    // The auth primary button is a vertical gradient, not a flat fill.
    public static let accentGradientTo = Color(.sRGB, red: 0.039216, green: 0.545098, blue: 0.431373, opacity: 1)  // #0a8b6e
    // The brand green set in TYPE — links, chips, badges, inline accents.
    // Same hue as the fill (167), lifted until it is actually readable:
    // 8.0:1 on canvas against the fill's 3.1:1. This one value replaces both
    // the old #1fe056 (a 137-hue green that clashed with every other green on
    // the page) and #62b9a5.
    public static let accentBright = Color(.sRGB, red: 0.117647, green: 0.721569, blue: 0.592157, opacity: 1)  // #1eb897
    public static let accentSoft = Color(.sRGB, red: 0.117647, green: 0.721569, blue: 0.592157, opacity: 1)  // #1eb897
    public static let gold = Color(.sRGB, red: 0.788235, green: 0.584314, blue: 0.419608, opacity: 1)  // #c9956b
    public static let error = Color(.sRGB, red: 0.898039, green: 0.243137, blue: 0.243137, opacity: 1)  // #e53e3e
    public static let online = Color(.sRGB, red: 0.192157, green: 0.784314, blue: 0.313725, opacity: 1)  // #31c850
    // Admin dashboard surfaces (Figma "Bookween UI" dashboard frames, 386:*).
    // Scoped to /admin on purpose: canvas, accent, text and text-muted are
    // already shared with the consumer app and map 1:1 to the frames, but the
    // dashboard's card/sidebar shades and hairline border are its own, so
    // redesigning it must not shift every surface on the public site.
    public static let adminSidebar = Color(.sRGB, red: 0.05098, green: 0.066667, blue: 0.090196, opacity: 1)  // #0d1117
    public static let adminSurface = Color(.sRGB, red: 0.086275, green: 0.105882, blue: 0.133333, opacity: 1)  // #161b22
    public static let adminBorder = Color(.sRGB, red: 0.478431, green: 0.541176, blue: 0.560784, opacity: 0.15)  // rgba(122, 138, 143, 0.15)
    // Chart/series colors for the dashboard's donut. CVD-validated against the
    // card surface (worst adjacent pair dE 13.3 protan / 15.3 tritan, both well
    // clear of the 8 threshold); the legend still carries real numbers so
    // identity is never color-alone.
    public static let adminWarning = Color(.sRGB, red: 0.960784, green: 0.619608, blue: 0.043137, opacity: 1)  // #f59e0b
    public static let adminDanger = Color(.sRGB, red: 0.972549, green: 0.443137, blue: 0.443137, opacity: 1)  // #f87171
    public static let adminPositive = Color(.sRGB, red: 0.086275, green: 0.639216, blue: 0.290196, opacity: 1)  // #16a34a
    public static let avatar1 = Color(.sRGB, red: 0.117647, green: 0.470588, blue: 0.392157, opacity: 1)  // #1e7864
    public static let avatar2 = Color(.sRGB, red: 0.54902, green: 0.313725, blue: 0.627451, opacity: 1)  // #8c50a0
    public static let avatar3 = Color(.sRGB, red: 0.156863, green: 0.352941, blue: 0.627451, opacity: 1)  // #285aa0
    public static let avatar4 = Color(.sRGB, red: 0.705882, green: 0.235294, blue: 0.313725, opacity: 1)  // #b43c50
    public static let avatar5 = Color(.sRGB, red: 0.078431, green: 0.392157, blue: 0.313725, opacity: 1)  // #146450
    public static let avatar6 = Color(.sRGB, red: 0.313725, green: 0.235294, blue: 0.54902, opacity: 1)  // #503c8c
    public static let avatar7 = Color(.sRGB, red: 0.627451, green: 0.392157, blue: 0.156863, opacity: 1)  // #a06428
    public static let avatar8 = Color(.sRGB, red: 0.156863, green: 0.313725, blue: 0.470588, opacity: 1)  // #285078
    public static let avatar9 = Color(.sRGB, red: 0.392157, green: 0.156863, blue: 0.313725, opacity: 1)  // #642850
    public static let avatar10 = Color(.sRGB, red: 0.235294, green: 0.509804, blue: 0.352941, opacity: 1)  // #3c825a
    public static let avatar11 = Color(.sRGB, red: 0.588235, green: 0.313725, blue: 0.196078, opacity: 1)  // #965032
    public static let avatar12 = Color(.sRGB, red: 0.196078, green: 0.392157, blue: 0.588235, opacity: 1)  // #326496
}

/// Every colour the compiled stylesheet paints, alpha variants included.
public enum BookweenColorsUsed {
    /// web: [&_.drawer-input]:bg-admin-sidebar .drawer-input, bg-admin-sidebar, hover:bg-admin-sidebar:hover, hover:bg-admin-sidebar/60:hover
    public static let c13_17_23_1 = Color(.sRGB, red: 0.05098, green: 0.066667, blue: 0.090196, opacity: 1)  // #0d1117
    /// web: bg-canvas, bg-canvas/80, border-canvas, text-canvas
    public static let c15_15_15_1 = Color(.sRGB, red: 0.058824, green: 0.058824, blue: 0.058824, opacity: 1)  // #0f0f0f
    /// web: [&_.drawer-input]:focus:border-accent .drawer-input:focus, bg-accent, bg-accent/[0.06], bg-accent/[0.08], bg-accent/[0.12], bg-accent/[0.13], +34 more
    public static let c15_107_87_1 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 1)  // #0f6b57
    /// web: bg-input, bg-message-input, hover:bg-message-input:hover
    public static let c19_19_19_1 = Color(.sRGB, red: 0.07451, green: 0.07451, blue: 0.07451, opacity: 1)  // #131313
    /// web: bg-avatar-5
    public static let c20_100_80_1 = Color(.sRGB, red: 0.078431, green: 0.392157, blue: 0.313725, opacity: 1)  // #146450
    /// web: hover:bg-accent-hover:hover, hover:text-accent-hover:hover, md:hover:bg-accent-hover:hover
    public static let c21_129_106_1 = Color(.sRGB, red: 0.082353, green: 0.505882, blue: 0.415686, opacity: 1)  // #15816a
    /// web: bg-chrome
    public static let c22_22_22_1 = Color(.sRGB, red: 0.086275, green: 0.086275, blue: 0.086275, opacity: 1)  // #161616
    /// web: bg-admin-surface
    public static let c22_27_34_1 = Color(.sRGB, red: 0.086275, green: 0.105882, blue: 0.133333, opacity: 1)  // #161b22
    /// web: bg-admin-positive, text-admin-positive
    public static let c22_163_74_1 = Color(.sRGB, red: 0.086275, green: 0.639216, blue: 0.290196, opacity: 1)  // #16a34a
    /// web: bg-card, bg-card/40, bg-card/60, bg-surface, bg-surface/40, hover:bg-card:hover, +3 more
    public static let c28_28_28_1 = Color(.sRGB, red: 0.109804, green: 0.109804, blue: 0.109804, opacity: 1)  // #1c1c1c
    /// web: bg-avatar-1
    public static let c30_120_100_1 = Color(.sRGB, red: 0.117647, green: 0.470588, blue: 0.392157, opacity: 1)  // #1e7864
    /// web: bg-accent-bright, bg-accent-soft, border-accent-bright/30, border-accent-bright/40, hover:text-accent-bright:hover, text-accent-bright, +1 more
    public static let c30_184_151_1 = Color(.sRGB, red: 0.117647, green: 0.721569, blue: 0.592157, opacity: 1)  // #1eb897
    /// web: bg-surface-hover, border-surface-hover, hover:bg-surface-hover:hover, hover:border-surface-hover:hover
    public static let c35_35_35_1 = Color(.sRGB, red: 0.137255, green: 0.137255, blue: 0.137255, opacity: 1)  // #232323
    /// web: bg-popup, bg-raised
    public static let c39_39_39_1 = Color(.sRGB, red: 0.152941, green: 0.152941, blue: 0.152941, opacity: 1)  // #272727
    /// web: bg-avatar-8
    public static let c40_80_120_1 = Color(.sRGB, red: 0.156863, green: 0.313725, blue: 0.470588, opacity: 1)  // #285078
    /// web: bg-avatar-3
    public static let c40_90_160_1 = Color(.sRGB, red: 0.156863, green: 0.352941, blue: 0.627451, opacity: 1)  // #285aa0
    /// web: bg-border, border-border, border-border/60, border-border/70, md:border-border, wide:border-border
    public static let c48_48_48_1 = Color(.sRGB, red: 0.188235, green: 0.188235, blue: 0.188235, opacity: 1)  // #303030
    /// web: bg-online, bg-online/12, text-online
    public static let c49_200_80_1 = Color(.sRGB, red: 0.192157, green: 0.784314, blue: 0.313725, opacity: 1)  // #31c850
    /// web: bg-avatar-12
    public static let c50_100_150_1 = Color(.sRGB, red: 0.196078, green: 0.392157, blue: 0.588235, opacity: 1)  // #326496
    /// web: bg-avatar-10
    public static let c60_130_90_1 = Color(.sRGB, red: 0.235294, green: 0.509804, blue: 0.352941, opacity: 1)  // #3c825a
    /// web: bg-border-strong, border-border-strong
    public static let c63_63_63_1 = Color(.sRGB, red: 0.247059, green: 0.247059, blue: 0.247059, opacity: 1)  // #3f3f3f
    /// web: bg-avatar-6
    public static let c80_60_140_1 = Color(.sRGB, red: 0.313725, green: 0.235294, blue: 0.54902, opacity: 1)  // #503c8c
    /// web: text-[#5ea3e0]
    public static let c94_163_224_1 = Color(.sRGB, red: 0.368627, green: 0.639216, blue: 0.878431, opacity: 1)  // #5ea3e0
    /// web: bg-avatar-9
    public static let c100_40_80_1 = Color(.sRGB, red: 0.392157, green: 0.156863, blue: 0.313725, opacity: 1)  // #642850
    /// web: bg-text-faint, text-text-faint
    public static let c112_112_122_1 = Color(.sRGB, red: 0.439216, green: 0.439216, blue: 0.478431, opacity: 1)  // #70707a
    /// web: bg-avatar-2
    public static let c140_80_160_1 = Color(.sRGB, red: 0.54902, green: 0.313725, blue: 0.627451, opacity: 1)  // #8c50a0
    /// web: bg-avatar-11
    public static let c150_80_50_1 = Color(.sRGB, red: 0.588235, green: 0.313725, blue: 0.196078, opacity: 1)  // #965032
    /// web: bg-text-muted, border-text-muted, border-text-muted/15, border-text-muted/30, border-text-muted/50, border-text-muted/60, +13 more
    public static let c150_150_159_1 = Color(.sRGB, red: 0.588235, green: 0.588235, blue: 0.623529, opacity: 1)  // #96969f
    /// web: bg-avatar-7
    public static let c160_100_40_1 = Color(.sRGB, red: 0.627451, green: 0.392157, blue: 0.156863, opacity: 1)  // #a06428
    /// web: text-text-secondary, wide:text-text-secondary
    public static let c176_176_182_1 = Color(.sRGB, red: 0.690196, green: 0.690196, blue: 0.713725, opacity: 1)  // #b0b0b6
    /// web: bg-avatar-4
    public static let c180_60_80_1 = Color(.sRGB, red: 0.705882, green: 0.235294, blue: 0.313725, opacity: 1)  // #b43c50
    /// web: bg-gold/15, text-gold
    public static let c201_149_107_1 = Color(.sRGB, red: 0.788235, green: 0.584314, blue: 0.419608, opacity: 1)  // #c9956b
    /// web: bg-[#DC3C3C]
    public static let c220_60_60_1 = Color(.sRGB, red: 0.862745, green: 0.235294, blue: 0.235294, opacity: 1)  // #DC3C3C
    /// web: bg-error, bg-error/10, bg-error/12, bg-error/15, bg-error/20, border-error, +9 more
    public static let c229_62_62_1 = Color(.sRGB, red: 0.898039, green: 0.243137, blue: 0.243137, opacity: 1)  // #e53e3e
    /// web: text-body
    public static let c232_232_236_1 = Color(.sRGB, red: 0.909804, green: 0.909804, blue: 0.92549, opacity: 1)  // #e8e8ec
    /// web: [&_.drawer-input]:text-text .drawer-input, bg-text, border-accent-contrast/30, border-accent-contrast/40, group-hover:text-text:is(:where(.group):hover *), hover:bg-text/10:hover, +12 more
    public static let c237_238_233_1 = Color(.sRGB, red: 0.929412, green: 0.933333, blue: 0.913725, opacity: 1)  // #edeee9
    /// web: bg-admin-warning/12, border-admin-warning, text-admin-warning
    public static let c245_158_11_1 = Color(.sRGB, red: 0.960784, green: 0.619608, blue: 0.043137, opacity: 1)  // #f59e0b
    /// web: bg-admin-danger, bg-admin-danger/12, border-admin-danger, border-admin-danger/40, border-admin-danger/60, hover:bg-admin-danger/10:hover, +2 more
    public static let c248_113_113_1 = Color(.sRGB, red: 0.972549, green: 0.443137, blue: 0.443137, opacity: 1)  // #f87171
    /// web: bg-white, text-white
    public static let c255_255_255_1 = Color(.sRGB, red: 1, green: 1, blue: 1, opacity: 1)  // #fff
    /// web: bg-black/25
    public static let c0_0_0_0.25 = Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 0.25)  // color-mix(in oklab, #000 25%, transparent)
    /// web: bg-black/50
    public static let c0_0_0_0.5 = Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 0.5)  // color-mix(in oklab, #000 50%, transparent)
    /// web: bg-black/55
    public static let c0_0_0_0.55 = Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 0.55)  // color-mix(in oklab, #000 55%, transparent)
    /// web: bg-black/60
    public static let c0_0_0_0.6 = Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 0.6)  // color-mix(in oklab, #000 60%, transparent)
    /// web: bg-black/70
    public static let c0_0_0_0.7 = Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 0.7)  // color-mix(in oklab, #000 70%, transparent)
    /// web: hover:bg-black/80:hover
    public static let c0_0_0_0.8 = Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 0.8)  // color-mix(in oklab, #000 80%, transparent)
    /// web: hover:bg-admin-sidebar/60:hover
    public static let c13_17_23_0.6 = Color(.sRGB, red: 0.05098, green: 0.066667, blue: 0.090196, opacity: 0.6)  // color-mix(in oklab, #0d1117 60%, transparent)
    /// web: bg-canvas/80
    public static let c15_15_15_0.8 = Color(.sRGB, red: 0.058824, green: 0.058824, blue: 0.058824, opacity: 0.8)  // color-mix(in oklab, #0f0f0f 80%, transparent)
    /// web: bg-accent/10, hover:bg-accent/10:hover, md:bg-accent/10
    public static let c15_107_87_0.1 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.1)  // color-mix(in oklab, #0f6b57 10%, transparent)
    /// web: bg-accent/[0.12], bg-accent/12
    public static let c15_107_87_0.12 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.12)  // color-mix(in oklab, #0f6b57 12%, transparent)
    /// web: bg-accent/[0.13]
    public static let c15_107_87_0.13 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.13)  // color-mix(in oklab, #0f6b57 13%, transparent)
    /// web: bg-accent/[0.15], bg-accent/15
    public static let c15_107_87_0.15 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.15)  // color-mix(in oklab, #0f6b57 15%, transparent)
    /// web: bg-accent/[0.18]
    public static let c15_107_87_0.18 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.18)  // color-mix(in oklab, #0f6b57 18%, transparent)
    /// web: bg-accent/20, hover:bg-accent/20:hover, md:hover:bg-accent/20:hover
    public static let c15_107_87_0.2 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.2)  // color-mix(in oklab, #0f6b57 20%, transparent)
    /// web: border-accent/25
    public static let c15_107_87_0.25 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.25)  // color-mix(in oklab, #0f6b57 25%, transparent)
    /// web: border-accent/30
    public static let c15_107_87_0.3 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.3)  // color-mix(in oklab, #0f6b57 30%, transparent)
    /// web: bg-accent/35, border-accent/35
    public static let c15_107_87_0.35 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.35)  // color-mix(in oklab, #0f6b57 35%, transparent)
    /// web: bg-accent/4
    public static let c15_107_87_0.04 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.04)  // color-mix(in oklab, #0f6b57 4%, transparent)
    /// web: bg-accent/40, border-accent/40, md:border-accent/40
    public static let c15_107_87_0.4 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.4)  // color-mix(in oklab, #0f6b57 40%, transparent)
    /// web: hover:bg-accent/45:hover
    public static let c15_107_87_0.45 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.45)  // color-mix(in oklab, #0f6b57 45%, transparent)
    /// web: bg-accent/[0.06]
    public static let c15_107_87_0.06 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.06)  // color-mix(in oklab, #0f6b57 6%, transparent)
    /// web: border-accent/60
    public static let c15_107_87_0.6 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.6)  // color-mix(in oklab, #0f6b57 60%, transparent)
    /// web: bg-accent/[0.08], bg-accent/8, hover:bg-accent/8:hover
    public static let c15_107_87_0.08 = Color(.sRGB, red: 0.058824, green: 0.419608, blue: 0.341176, opacity: 0.08)  // color-mix(in oklab, #0f6b57 8%, transparent)
    /// web: bg-card/40, bg-surface/40
    public static let c28_28_28_0.4 = Color(.sRGB, red: 0.109804, green: 0.109804, blue: 0.109804, opacity: 0.4)  // color-mix(in oklab, #1c1c1c 40%, transparent)
    /// web: bg-card/60
    public static let c28_28_28_0.6 = Color(.sRGB, red: 0.109804, green: 0.109804, blue: 0.109804, opacity: 0.6)  // color-mix(in oklab, #1c1c1c 60%, transparent)
    /// web: border-accent-bright/30
    public static let c30_184_151_0.3 = Color(.sRGB, red: 0.117647, green: 0.721569, blue: 0.592157, opacity: 0.3)  // color-mix(in oklab, #1eb897 30%, transparent)
    /// web: border-accent-bright/40
    public static let c30_184_151_0.4 = Color(.sRGB, red: 0.117647, green: 0.721569, blue: 0.592157, opacity: 0.4)  // color-mix(in oklab, #1eb897 40%, transparent)
    /// web: border-border/60
    public static let c48_48_48_0.6 = Color(.sRGB, red: 0.188235, green: 0.188235, blue: 0.188235, opacity: 0.6)  // color-mix(in oklab, #303030 60%, transparent)
    /// web: border-border/70
    public static let c48_48_48_0.7 = Color(.sRGB, red: 0.188235, green: 0.188235, blue: 0.188235, opacity: 0.7)  // color-mix(in oklab, #303030 70%, transparent)
    /// web: bg-[#3182ce]/15
    public static let c49_130_206_0.15 = Color(.sRGB, red: 0.192157, green: 0.509804, blue: 0.807843, opacity: 0.15)  // color-mix(in oklab, #3182ce 15%, transparent)
    /// web: bg-online/12
    public static let c49_200_80_0.12 = Color(.sRGB, red: 0.192157, green: 0.784314, blue: 0.313725, opacity: 0.12)  // color-mix(in oklab, #31c850 12%, transparent)
    /// web: border-text-muted/15, text-text-muted/15
    public static let c150_150_159_0.15 = Color(.sRGB, red: 0.588235, green: 0.588235, blue: 0.623529, opacity: 0.15)  // color-mix(in oklab, #96969f 15%, transparent)
    /// web: border-text-muted/30
    public static let c150_150_159_0.3 = Color(.sRGB, red: 0.588235, green: 0.588235, blue: 0.623529, opacity: 0.3)  // color-mix(in oklab, #96969f 30%, transparent)
    /// web: hover:border-text-muted/40:hover
    public static let c150_150_159_0.4 = Color(.sRGB, red: 0.588235, green: 0.588235, blue: 0.623529, opacity: 0.4)  // color-mix(in oklab, #96969f 40%, transparent)
    /// web: border-text-muted/50, hover:border-text-muted/50:hover, placeholder:text-text-muted/50::placeholder, text-text-muted/50
    public static let c150_150_159_0.5 = Color(.sRGB, red: 0.588235, green: 0.588235, blue: 0.623529, opacity: 0.5)  // color-mix(in oklab, #96969f 50%, transparent)
    /// web: border-text-muted/60
    public static let c150_150_159_0.6 = Color(.sRGB, red: 0.588235, green: 0.588235, blue: 0.623529, opacity: 0.6)  // color-mix(in oklab, #96969f 60%, transparent)
    /// web: placeholder:text-text-muted/65::placeholder
    public static let c150_150_159_0.65 = Color(.sRGB, red: 0.588235, green: 0.588235, blue: 0.623529, opacity: 0.65)  // color-mix(in oklab, #96969f 65%, transparent)
    /// web: text-text-muted/70
    public static let c150_150_159_0.7 = Color(.sRGB, red: 0.588235, green: 0.588235, blue: 0.623529, opacity: 0.7)  // color-mix(in oklab, #96969f 70%, transparent)
    /// web: bg-gold/15
    public static let c201_149_107_0.15 = Color(.sRGB, red: 0.788235, green: 0.584314, blue: 0.419608, opacity: 0.15)  // color-mix(in oklab, #c9956b 15%, transparent)
    /// web: bg-error/10, hover:bg-error/10:hover, md:bg-error/10
    public static let c229_62_62_0.1 = Color(.sRGB, red: 0.898039, green: 0.243137, blue: 0.243137, opacity: 0.1)  // color-mix(in oklab, #e53e3e 10%, transparent)
    /// web: bg-error/12
    public static let c229_62_62_0.12 = Color(.sRGB, red: 0.898039, green: 0.243137, blue: 0.243137, opacity: 0.12)  // color-mix(in oklab, #e53e3e 12%, transparent)
    /// web: bg-error/15
    public static let c229_62_62_0.15 = Color(.sRGB, red: 0.898039, green: 0.243137, blue: 0.243137, opacity: 0.15)  // color-mix(in oklab, #e53e3e 15%, transparent)
    /// web: bg-error/20
    public static let c229_62_62_0.2 = Color(.sRGB, red: 0.898039, green: 0.243137, blue: 0.243137, opacity: 0.2)  // color-mix(in oklab, #e53e3e 20%, transparent)
    /// web: hover:bg-error/25:hover
    public static let c229_62_62_0.25 = Color(.sRGB, red: 0.898039, green: 0.243137, blue: 0.243137, opacity: 0.25)  // color-mix(in oklab, #e53e3e 25%, transparent)
    /// web: border-error/40
    public static let c229_62_62_0.4 = Color(.sRGB, red: 0.898039, green: 0.243137, blue: 0.243137, opacity: 0.4)  // color-mix(in oklab, #e53e3e 40%, transparent)
    /// web: border-error/50
    public static let c229_62_62_0.5 = Color(.sRGB, red: 0.898039, green: 0.243137, blue: 0.243137, opacity: 0.5)  // color-mix(in oklab, #e53e3e 50%, transparent)
    /// web: hover:bg-error/[0.08]:hover
    public static let c229_62_62_0.08 = Color(.sRGB, red: 0.898039, green: 0.243137, blue: 0.243137, opacity: 0.08)  // color-mix(in oklab, #e53e3e 8%, transparent)
    /// web: hover:bg-text/10:hover
    public static let c237_238_233_0.1 = Color(.sRGB, red: 0.929412, green: 0.933333, blue: 0.913725, opacity: 0.1)  // color-mix(in oklab, #edeee9 10%, transparent)
    /// web: hover:bg-text/3:hover
    public static let c237_238_233_0.03 = Color(.sRGB, red: 0.929412, green: 0.933333, blue: 0.913725, opacity: 0.03)  // color-mix(in oklab, #edeee9 3%, transparent)
    /// web: border-accent-contrast/30, placeholder:text-text/30::placeholder
    public static let c237_238_233_0.3 = Color(.sRGB, red: 0.929412, green: 0.933333, blue: 0.913725, opacity: 0.3)  // color-mix(in oklab, #edeee9 30%, transparent)
    /// web: border-accent-contrast/40
    public static let c237_238_233_0.4 = Color(.sRGB, red: 0.929412, green: 0.933333, blue: 0.913725, opacity: 0.4)  // color-mix(in oklab, #edeee9 40%, transparent)
    /// web: text-accent-contrast/70, text-text/70
    public static let c237_238_233_0.7 = Color(.sRGB, red: 0.929412, green: 0.933333, blue: 0.913725, opacity: 0.7)  // color-mix(in oklab, #edeee9 70%, transparent)
    /// web: bg-admin-warning/12
    public static let c245_158_11_0.12 = Color(.sRGB, red: 0.960784, green: 0.619608, blue: 0.043137, opacity: 0.12)  // color-mix(in oklab, #f59e0b 12%, transparent)
    /// web: hover:bg-admin-danger/10:hover
    public static let c248_113_113_0.1 = Color(.sRGB, red: 0.972549, green: 0.443137, blue: 0.443137, opacity: 0.1)  // color-mix(in oklab, #f87171 10%, transparent)
    /// web: bg-admin-danger/12
    public static let c248_113_113_0.12 = Color(.sRGB, red: 0.972549, green: 0.443137, blue: 0.443137, opacity: 0.12)  // color-mix(in oklab, #f87171 12%, transparent)
    /// web: border-admin-danger/40
    public static let c248_113_113_0.4 = Color(.sRGB, red: 0.972549, green: 0.443137, blue: 0.443137, opacity: 0.4)  // color-mix(in oklab, #f87171 40%, transparent)
    /// web: border-admin-danger/60
    public static let c248_113_113_0.6 = Color(.sRGB, red: 0.972549, green: 0.443137, blue: 0.443137, opacity: 0.6)  // color-mix(in oklab, #f87171 60%, transparent)
    /// web: hover:bg-admin-danger/85:hover
    public static let c248_113_113_0.85 = Color(.sRGB, red: 0.972549, green: 0.443137, blue: 0.443137, opacity: 0.85)  // color-mix(in oklab, #f87171 85%, transparent)
    /// web: hover:bg-white/[0.02]:hover
    public static let c255_255_255_0.02 = Color(.sRGB, red: 1, green: 1, blue: 1, opacity: 0.02)  // color-mix(in oklab, #fff 2%, transparent)
    /// web: hover:bg-white/[0.03]:hover
    public static let c255_255_255_0.03 = Color(.sRGB, red: 1, green: 1, blue: 1, opacity: 0.03)  // color-mix(in oklab, #fff 3%, transparent)
    /// web: bg-white/[0.04], hover:bg-white/[0.04]:hover
    public static let c255_255_255_0.04 = Color(.sRGB, red: 1, green: 1, blue: 1, opacity: 0.04)  // color-mix(in oklab, #fff 4%, transparent)
    /// web: bg-white/[0.05]
    public static let c255_255_255_0.05 = Color(.sRGB, red: 1, green: 1, blue: 1, opacity: 0.05)  // color-mix(in oklab, #fff 5%, transparent)
    /// web: bg-white/[0.06], hover:bg-white/[0.06]:hover
    public static let c255_255_255_0.06 = Color(.sRGB, red: 1, green: 1, blue: 1, opacity: 0.06)  // color-mix(in oklab, #fff 6%, transparent)
    // unparsed: color-mix(in oklab, oklch(82.8% 0.189 84.429) 10%, transparent)
    // unparsed: color-mix(in srgb, oklch(82.8% 0.189 84.429) 10%, transparent)
    // unparsed: oklch(82.8% 0.189 84.429)
    /// web: [&_.drawer-input]:border-admin-border .drawer-input, bg-admin-border, border-admin-border
    public static let c122_138_143_0.15 = Color(.sRGB, red: 0.478431, green: 0.541176, blue: 0.560784, opacity: 0.15)  // rgba(122, 138, 143, 0.15)
    /// web: bg-transparent, border-transparent, disabled:hover:bg-transparent:disabled:hover, lg:bg-transparent, md:bg-transparent, md:hover:bg-transparent:hover
    public static let c0_0_0_0 = Color(.sRGB, red: 0, green: 0, blue: 0, opacity: 0)  // transparent
}

/// Font sizes in CSS pixels. On iOS a point is a CSS pixel at 1x, so these transfer directly.
public enum BookweenFontSize {
    /// web: text-[7px]
    public static let sp7: CGFloat = 7
    /// web: text-[8px]
    public static let sp8: CGFloat = 8
    /// web: text-[9px]
    public static let sp9: CGFloat = 9
    /// web: text-[10px]
    public static let sp10: CGFloat = 10
    /// web: lg:text-[11px], md:text-[11px], text-[11px]
    public static let sp11: CGFloat = 11
    /// web: md:text-xs, text-[12px], text-xs
    public static let sp12: CGFloat = 12
    /// web: [&_.drawer-input]:text-[13px] .drawer-input, md:text-[13px], text-[13px], wide:text-[13px]
    public static let sp13: CGFloat = 13
    /// web: md:text-sm, text-[14px], text-sm
    public static let sp14: CGFloat = 14
    /// web: lg:text-[15px], md:text-[15px], text-[15px]
    public static let sp15: CGFloat = 15
    /// web: md:text-base, sm:text-base, text-[16px], text-base
    public static let sp16: CGFloat = 16
    /// web: lg:text-[17px], md:[&>span:first-child]:text-[17px] > span:first-child, md:text-[17px], text-[17px]
    public static let sp17: CGFloat = 17
    /// web: md:text-[18px], md:text-lg, text-[18px], text-lg
    public static let sp18: CGFloat = 18
    /// web: text-[19px]
    public static let sp19: CGFloat = 19
    /// web: md:text-[20px], md:text-xl, text-[20px], text-xl
    public static let sp20: CGFloat = 20
    /// web: text-[21px]
    public static let sp21: CGFloat = 21
    /// web: md:text-[22px], text-[22px]
    public static let sp22: CGFloat = 22
    /// web: text-[23px]
    public static let sp23: CGFloat = 23
    /// web: md:text-2xl, text-[24px], text-2xl
    public static let sp24: CGFloat = 24
    /// web: md:text-[26px]
    public static let sp26: CGFloat = 26
    /// web: text-[27px]
    public static let sp27: CGFloat = 27
    /// web: md:text-[28px], text-[28px]
    public static let sp28: CGFloat = 28
    /// web: text-[29px]
    public static let sp29: CGFloat = 29
    /// web: lg:text-[30px], md:text-[30px], md:text-3xl, text-[30px], text-3xl
    public static let sp30: CGFloat = 30
    /// web: md:text-[32px], text-[32px]
    public static let sp32: CGFloat = 32
    /// web: text-[34px]
    public static let sp34: CGFloat = 34
    /// web: md:text-[36px], sm:text-4xl, text-[36px]
    public static let sp36: CGFloat = 36
    /// web: text-[38px]
    public static let sp38: CGFloat = 38
    /// web: md:text-[40px]
    public static let sp40: CGFloat = 40
    /// web: md:text-[42px]
    public static let sp42: CGFloat = 42
    /// web: md:text-[44px]
    public static let sp44: CGFloat = 44
    /// web: md:text-5xl
    public static let sp48: CGFloat = 48
}

/// CSS line-heights.
/// ///
/// /// A bare number is a multiplier of the font size. SwiftUI's .lineSpacing is
/// /// EXTRA space between lines, not the total, so the conversion is:
/// ///     lineSpacing = fontSize * ratio - fontSize
/// /// Using the ratio directly as lineSpacing sets lines roughly twice as far
/// /// apart as the web, which is the single easiest way to make a ported
/// /// article page look wrong.
public enum BookweenLineHeight {
    public static let lh1: CGFloat = 1
    public static let lh1_111111: CGFloat = 1.111111
    public static let lh1_14: CGFloat = 1.14
    public static let lh1_2: CGFloat = 1.2
    public static let lh1_25: CGFloat = 1.25
    public static let lh1_333333: CGFloat = 1.333333
    public static let lh1_35: CGFloat = 1.35
    public static let lh1_375: CGFloat = 1.375
    public static let lh1_4: CGFloat = 1.4
    public static let lh1_428571: CGFloat = 1.428571
    public static let lh1_45: CGFloat = 1.45
    public static let lh1_5: CGFloat = 1.5
    public static let lh1_55: CGFloat = 1.55
    public static let lh1_555556: CGFloat = 1.555556
    public static let lh1_6: CGFloat = 1.6
    public static let lh1_625: CGFloat = 1.625
    public static let lh1_75: CGFloat = 1.75
    public static let lh1_8: CGFloat = 1.8
    public static let lh12: CGFloat = 12
    public static let lh15: CGFloat = 15
    public static let lh16: CGFloat = 16
    public static let lh17: CGFloat = 17
    public static let lh18: CGFloat = 18
    public static let lh20: CGFloat = 20
    public static let lh21: CGFloat = 21
    public static let lh22: CGFloat = 22
    public static let lh24: CGFloat = 24
    public static let lh28: CGFloat = 28
    public static let lh32: CGFloat = 32
    public static let lh34: CGFloat = 34
    public static let lh36: CGFloat = 36
    public static let lh56: CGFloat = 56
}

/// Letter spacing.
/// ///
/// /// SwiftUI's .tracking takes POINTS, and CSS em is relative to the element's
/// /// own font size, so an em value must be multiplied by the font size at the
/// /// call site: .tracking(BookweenLetterSpacing.emneg0_015 * fontSize).
public enum BookweenLetterSpacing {
    public static let emneg0_015: CGFloat = -0.015  // em — multiply by the font size
    public static let em0: CGFloat = 0  // em — multiply by the font size
    public static let em0_025: CGFloat = 0.025  // em — multiply by the font size
    public static let em0_04: CGFloat = 0.04  // em — multiply by the font size
    public static let em0_06: CGFloat = 0.06  // em — multiply by the font size
    public static let em0_08: CGFloat = 0.08  // em — multiply by the font size
    public static let em0_1: CGFloat = 0.1  // em — multiply by the font size
    public static let em0_12: CGFloat = 0.12  // em — multiply by the font size
    public static let ls0_3: CGFloat = 0.3  // points
    public static let em0_4: CGFloat = 0.4  // em — multiply by the font size
    public static let ls0_45: CGFloat = 0.45  // points
    public static let ls0_5: CGFloat = 0.5  // points
    public static let ls0_7: CGFloat = 0.7  // points
    public static let ls0_8: CGFloat = 0.8  // points
    public static let ls1: CGFloat = 1  // points
    public static let ls1_5: CGFloat = 1.5  // points
}

/// Weights in use.
public enum BookweenFontWeight {
    /// web: font-normal
    public static let w400 = Font.Weight.regular  // 400
    /// web: font-medium, wide:font-medium
    public static let w500 = Font.Weight.medium  // 500
    /// web: font-semibold, lg:font-semibold, md:font-semibold
    public static let w600 = Font.Weight.semibold  // 600
    /// web: font-bold, md:font-bold
    public static let w700 = Font.Weight.bold  // 700
    /// web: font-extrabold, md:font-extrabold
    public static let w800 = Font.Weight.heavy  // 800
}

/// Corner radii. rounded-xs/sm/xl carry Bookween's values, not Tailwind's.
public enum BookweenRadius {
    /// web: md:rounded-none
    public static let dp0: CGFloat = 0
    /// web: rounded, rounded-bl, rounded-br
    public static let dp4: CGFloat = 4
    /// web: rounded-md, rounded-xs
    public static let dp6: CGFloat = 6
    /// web: [&_.drawer-input]:rounded-lg .drawer-input, rounded-lg, rounded-sm
    public static let dp8: CGFloat = 8
    /// web: md:rounded-control, rounded-control
    public static let dp10: CGFloat = 10
    /// web: md:rounded-card, md:rounded-t-card, md:rounded-t-card, rounded-card, rounded-t-card, rounded-t-card, +2 more
    public static let dp14: CGFloat = 14
    /// web: md:rounded-2xl, rounded-2xl
    public static let dp16: CGFloat = 16
    /// web: md:rounded-xl, rounded-t-xl, rounded-t-xl, rounded-xl
    public static let dp20: CGFloat = 20
    /// web: lg:rounded-pill, md:rounded-pill, rounded-pill
    public static let dp999: CGFloat = 999
}

/// Padding, margin and gap values in use.
public enum BookweenSpacing {
    /// web: -mx-6
    public static let dpneg24: CGFloat = -24
    /// web: -mx-4
    public static let dpneg16: CGFloat = -16
    /// web: -ml-3, lg:-ml-3
    public static let dpneg12: CGFloat = -12
    /// web: -ml-2, -mr-2, -mx-2
    public static let dpneg8: CGFloat = -8
    /// web: -ml-1.5, -mt-1.5
    public static let dpneg6: CGFloat = -6
    /// web: -ml-1, -mr-1, -mt-1
    public static let dpneg4: CGFloat = -4
    /// web: lg:sr-only, sr-only
    public static let dpneg1: CGFloat = -1
    /// web: gap-0, lg:mt-0, lg:mx-0, lg:pb-0, lg:pt-0, lg:px-0, +21 more
    public static let dp0: CGFloat = 0
    /// web: gap-0.5, gap-y-0.5, mt-0.5, mx-0.5, py-0.5
    public static let dp2: CGFloat = 2
    /// web: py-[3px]
    public static let dp3: CGFloat = 3
    /// web: gap-1, gap-y-1, md:pb-1, md:py-1, ml-1, mr-1, +8 more
    public static let dp4: CGFloat = 4
    /// web: gap-[5px]
    public static let dp5: CGFloat = 5
    /// web: gap-1.5, md:gap-1.5, md:py-[6px], md:py-1.5, mt-1.5, my-1.5, +3 more
    public static let dp6: CGFloat = 6
    /// web: [&_.drawer-input]:py-2 .drawer-input, gap-2, gap-x-2, gap-y-2, mb-2, md:gap-2, +11 more
    public static let dp8: CGFloat = 8
    /// web: gap-[9px], md:px-[9px]
    public static let dp9: CGFloat = 9
    /// web: gap-2.5, md:gap-2.5, md:px-2.5, md:py-2.5, mt-2.5, pt-2.5, +2 more
    public static let dp10: CGFloat = 10
    /// web: px-[11px]
    public static let dp11: CGFloat = 11
    /// web: [&_.drawer-input]:px-3 .drawer-input, gap-3, gap-x-3, gap-y-3, lg:mt-3, mb-3, +17 more
    public static let dp12: CGFloat = 12
    /// web: pl-[13px]
    public static let dp13: CGFloat = 13
    /// web: gap-3.5, md:gap-[14px], md:gap-3.5, md:p-3.5, md:px-3.5, mt-[14px], +5 more
    public static let dp14: CGFloat = 14
    /// web: gap-4, gap-x-4, lg:gap-4, mb-4, md:gap-4, md:gap-x-4, +17 more
    public static let dp16: CGFloat = 16
    /// web: gap-[18px], lg:gap-[18px], md:gap-[18px], md:mr-[18px], md:p-[18px], md:pl-[18px], +3 more
    public static let dp18: CGFloat = 18
    /// web: gap-5, gap-x-5, gap-y-5, lg:gap-5, lg:px-5, mb-5, +17 more
    public static let dp20: CGFloat = 20
    /// web: gap-6, lg:pt-6, md:gap-6, md:mt-6, md:mx-6, md:p-6, +12 more
    public static let dp24: CGFloat = 24
    /// web: lg:px-7, md:py-7, mt-7, pb-7, pl-7, pt-7, +2 more
    public static let dp28: CGFloat = 28
    /// web: md:mt-[30px], wide:p-[30px]
    public static let dp30: CGFloat = 30
    /// web: gap-8, gap-x-8, lg:mt-8, md:mb-8, md:mt-8, md:p-8, +11 more
    public static let dp32: CGFloat = 32
    /// web: pl-[34px]
    public static let dp34: CGFloat = 34
    /// web: md:mt-9, md:pt-9, pb-9, pl-9, pt-9
    public static let dp36: CGFloat = 36
    /// web: gap-10, gap-x-10, lg:px-10, md:gap-x-10, md:mt-10, md:p-10, +12 more
    public static let dp40: CGFloat = 40
    /// web: pl-[42px]
    public static let dp42: CGFloat = 42
    /// web: md:mt-12, md:pb-12, md:pt-12, md:py-12, mt-12, pr-12, +3 more
    public static let dp48: CGFloat = 48
    /// web: lg:mt-[52px], lg:py-[52px]
    public static let dp52: CGFloat = 52
    /// web: md:ml-14, md:py-14, mt-14, py-14, sm:py-14
    public static let dp56: CGFloat = 56
    /// web: lg:mt-[60px], md:gap-[60px]
    public static let dp60: CGFloat = 60
    /// web: lg:py-16, md:pb-16, md:py-16, pb-16, pt-16, py-16
    public static let dp64: CGFloat = 64
    /// web: md:pb-20, pb-20
    public static let dp80: CGFloat = 80
    /// web: lg:py-24, md:pt-24, pb-24, pt-24, py-24
    public static let dp96: CGFloat = 96
    /// web: pb-28
    public static let dp112: CGFloat = 112
}

/// Width and height values in use.
public enum BookweenSize {
    /// web: max-w-0, md:min-h-0, md:min-w-0, min-h-0, min-w-0, size-0, +1 more
    public static let dp0: CGFloat = 0
    /// web: h-px, lg:sr-only, lg:sr-only, sr-only, sr-only, w-px
    public static let dp1: CGFloat = 1
    /// web: h-0.5
    public static let dp2: CGFloat = 2
    /// web: w-[3px]
    public static let dp3: CGFloat = 3
    /// web: h-1, size-1, size-1
    public static let dp4: CGFloat = 4
    /// web: h-1.5, size-1.5, size-1.5, w-1.5
    public static let dp6: CGFloat = 6
    /// web: md:size-[7px], md:size-[7px], size-[7px], size-[7px]
    public static let dp7: CGFloat = 7
    /// web: md:size-2, md:size-2, size-2, size-2, w-2
    public static let dp8: CGFloat = 8
    /// web: h-2.5, size-2.5, size-2.5, w-2.5
    public static let dp10: CGFloat = 10
    /// web: size-[11px], size-[11px]
    public static let dp11: CGFloat = 11
    /// web: h-3, size-[12px], size-[12px], size-3, size-3
    public static let dp12: CGFloat = 12
    /// web: h-3.5, size-3.5, size-3.5
    public static let dp14: CGFloat = 14
    /// web: h-4, md:size-4, md:size-4, min-w-4, size-4, size-4, +1 more
    public static let dp16: CGFloat = 16
    /// web: md:[&>svg]:size-[18px] > svg, md:[&>svg]:size-[18px] > svg, md:size-[18px], md:size-[18px], size-[18px], size-[18px]
    public static let dp18: CGFloat = 18
    /// web: size-[19px], size-[19px]
    public static let dp19: CGFloat = 19
    /// web: [&>svg]:size-5 > svg, [&>svg]:size-5 > svg, h-5, md:size-5, md:size-5, size-5, +1 more
    public static let dp20: CGFloat = 20
    /// web: h-[21px], size-[21px], size-[21px]
    public static let dp21: CGFloat = 21
    /// web: size-[22px], size-[22px]
    public static let dp22: CGFloat = 22
    /// web: h-[23px]
    public static let dp23: CGFloat = 23
    /// web: h-6, md:h-6, size-6, size-6, w-6
    public static let dp24: CGFloat = 24
    /// web: h-7, md:size-7, md:size-7, size-7, size-7, w-7
    public static let dp28: CGFloat = 28
    /// web: h-[29px]
    public static let dp29: CGFloat = 29
    /// web: h-[30px], size-[30px], size-[30px]
    public static let dp30: CGFloat = 30
    /// web: h-8, md:h-8, size-8, size-8, w-8
    public static let dp32: CGFloat = 32
    /// web: md:size-[34px], md:size-[34px]
    public static let dp34: CGFloat = 34
    /// web: h-9, lg:h-9, md:h-9, md:size-9, md:size-9, size-9, +2 more
    public static let dp36: CGFloat = 36
    /// web: h-[37px]
    public static let dp37: CGFloat = 37
    /// web: h-[38px], min-h-[38px]
    public static let dp38: CGFloat = 38
    /// web: h-[39px], w-[39px]
    public static let dp39: CGFloat = 39
    /// web: h-10, min-h-10, size-10, size-10, w-10
    public static let dp40: CGFloat = 40
    /// web: h-[42px], md:h-[42px], md:size-[42px], md:size-[42px], size-[42px], size-[42px]
    public static let dp42: CGFloat = 42
    /// web: h-11, lg:size-11, lg:size-11, md:h-11, md:size-11, md:size-11, +4 more
    public static let dp44: CGFloat = 44
    /// web: md:[&>span:first-child]:size-[46px] > span:first-child, md:[&>span:first-child]:size-[46px] > span:first-child, md:h-[46px], md:min-h-[46px], md:size-[46px], md:size-[46px]
    public static let dp46: CGFloat = 46
    /// web: h-12, lg:w-12, md:h-12, md:size-12, md:size-12, min-h-12, +3 more
    public static let dp48: CGFloat = 48
    /// web: h-[52px], lg:h-[52px], lg:w-[52px], min-h-[52px], size-[52px], size-[52px], +1 more
    public static let dp52: CGFloat = 52
    /// web: h-14, md:h-[56px], min-h-14, size-14, size-14, w-14, +1 more
    public static let dp56: CGFloat = 56
    /// web: w-[58px]
    public static let dp58: CGFloat = 58
    /// web: h-[60px], md:h-[60px], w-[60px]
    public static let dp60: CGFloat = 60
    /// web: md:h-[62px]
    public static let dp62: CGFloat = 62
    /// web: h-16, md:size-16, md:size-16, size-16, size-16, w-[64px]
    public static let dp64: CGFloat = 64
    /// web: h-[66px]
    public static let dp66: CGFloat = 66
    /// web: h-[72px], size-[72px], size-[72px], w-[72px]
    public static let dp72: CGFloat = 72
    /// web: h-[76px], md:h-[76px], w-[76px]
    public static let dp76: CGFloat = 76
    /// web: md:h-[78px]
    public static let dp78: CGFloat = 78
    /// web: md:h-nav, size-20, size-20, w-[80px], w-20
    public static let dp80: CGFloat = 80
    /// web: md:h-[82px]
    public static let dp82: CGFloat = 82
    /// web: h-[84px], w-[84px]
    public static let dp84: CGFloat = 84
    /// web: w-[86px]
    public static let dp86: CGFloat = 86
    /// web: size-[88px], size-[88px]
    public static let dp88: CGFloat = 88
    /// web: h-[90px], w-[90px]
    public static let dp90: CGFloat = 90
    /// web: md:w-[92px]
    public static let dp92: CGFloat = 92
    /// web: h-24, w-24
    public static let dp96: CGFloat = 96
    /// web: w-[100px]
    public static let dp100: CGFloat = 100
    /// web: md:size-[104px], md:size-[104px], w-[104px]
    public static let dp104: CGFloat = 104
    /// web: md:min-h-[108px]
    public static let dp108: CGFloat = 108
    /// web: md:w-[110px], w-[110px]
    public static let dp110: CGFloat = 110
    /// web: md:h-28, w-28
    public static let dp112: CGFloat = 112
    /// web: md:size-[120px], md:size-[120px], w-[120px]
    public static let dp120: CGFloat = 120
    /// web: md:w-[127px]
    public static let dp127: CGFloat = 127
    /// web: h-32, w-32
    public static let dp128: CGFloat = 128
    /// web: w-[130px]
    public static let dp130: CGFloat = 130
    /// web: w-[140px]
    public static let dp140: CGFloat = 140
    /// web: md:w-[141px]
    public static let dp141: CGFloat = 141
    /// web: w-36
    public static let dp144: CGFloat = 144
    /// web: max-w-[145px]
    public static let dp145: CGFloat = 145
    /// web: w-[150px]
    public static let dp150: CGFloat = 150
    /// web: h-40, md:size-40, md:size-40, w-[160px], w-40
    public static let dp160: CGFloat = 160
    /// web: w-[170px]
    public static let dp170: CGFloat = 170
    /// web: h-[180px], w-[180px]
    public static let dp180: CGFloat = 180
    /// web: w-[190px]
    public static let dp190: CGFloat = 190
    /// web: w-48
    public static let dp192: CGFloat = 192
    /// web: w-[200px]
    public static let dp200: CGFloat = 200
    /// web: w-52
    public static let dp208: CGFloat = 208
    /// web: max-w-[220px], min-w-[220px]
    public static let dp220: CGFloat = 220
    /// web: lg:h-56, w-56
    public static let dp224: CGFloat = 224
    /// web: md:min-h-[230px], w-[230px]
    public static let dp230: CGFloat = 230
    /// web: md:w-[240px], min-h-[240px], size-[240px], size-[240px], w-[240px], w-60
    public static let dp240: CGFloat = 240
    /// web: w-[252px]
    public static let dp252: CGFloat = 252
    /// web: lg:h-64, max-h-64, w-64
    public static let dp256: CGFloat = 256
    /// web: max-w-[260px], md:max-w-[260px], md:w-[260px], w-[260px]
    public static let dp260: CGFloat = 260
    /// web: max-w-[270px]
    public static let dp270: CGFloat = 270
    /// web: max-w-[280px], md:w-[280px]
    public static let dp280: CGFloat = 280
    /// web: max-h-72
    public static let dp288: CGFloat = 288
    /// web: max-w-[290px]
    public static let dp290: CGFloat = 290
    /// web: w-[300px]
    public static let dp300: CGFloat = 300
    /// web: max-w-[303px]
    public static let dp303: CGFloat = 303
    /// web: lg:w-80, max-w-[320px], md:max-w-[320px], sm:w-[320px]
    public static let dp320: CGFloat = 320
    /// web: max-w-[327px]
    public static let dp327: CGFloat = 327
    /// web: md:w-[330px]
    public static let dp330: CGFloat = 330
    /// web: max-w-[340px], md:w-[340px]
    public static let dp340: CGFloat = 340
    /// web: md:max-w-[343px]
    public static let dp343: CGFloat = 343
    /// web: md:w-[360px], min-h-[360px]
    public static let dp360: CGFloat = 360
    /// web: min-h-[363px]
    public static let dp363: CGFloat = 363
    /// web: max-w-[380px], md:w-[380px]
    public static let dp380: CGFloat = 380
    /// web: lg:w-96, max-w-sm
    public static let dp384: CGFloat = 384
    /// web: max-w-[400px], md:max-w-[400px], md:w-[400px], xl:w-[400px]
    public static let dp400: CGFloat = 400
    /// web: max-w-[420px], md:w-[420px], w-[420px]
    public static let dp420: CGFloat = 420
    /// web: md:max-w-[440px], xl:w-[440px]
    public static let dp440: CGFloat = 440
    /// web: max-w-md
    public static let dp448: CGFloat = 448
    /// web: md:w-[480px]
    public static let dp480: CGFloat = 480
    /// web: lg:max-w-[496px]
    public static let dp496: CGFloat = 496
    /// web: md:w-[500px]
    public static let dp500: CGFloat = 500
    /// web: max-w-[520px], md:h-[520px], md:max-w-[520px]
    public static let dp520: CGFloat = 520
    /// web: md:w-[540px]
    public static let dp540: CGFloat = 540
    /// web: lg:max-w-[556px]
    public static let dp556: CGFloat = 556
    /// web: max-w-[560px], md:h-[560px], md:max-w-[560px]
    public static let dp560: CGFloat = 560
    /// web: min-h-[570px]
    public static let dp570: CGFloat = 570
    /// web: max-w-xl
    public static let dp576: CGFloat = 576
    /// web: md:max-w-[600px]
    public static let dp600: CGFloat = 600
    /// web: md:w-[620px]
    public static let dp620: CGFloat = 620
    /// web: container, max-w-[640px], md:max-w-[640px], min-w-[640px]
    public static let dp640: CGFloat = 640
    /// web: lg:max-w-[656px]
    public static let dp656: CGFloat = 656
    /// web: md:max-w-[680px], md:max-w-[var(--size-article-content)]
    public static let dp680: CGFloat = 680
    /// web: md:max-w-[700px]
    public static let dp700: CGFloat = 700
    /// web: max-w-[720px], md:max-w-[720px], min-w-[720px]
    public static let dp720: CGFloat = 720
    /// web: max-w-[760px], md:max-w-[760px], min-w-[760px]
    public static let dp760: CGFloat = 760
    /// web: lg:max-w-[764px]
    public static let dp764: CGFloat = 764
    /// web: container
    public static let dp768: CGFloat = 768
    /// web: max-w-[800px], md:max-w-[800px]
    public static let dp800: CGFloat = 800
    /// web: min-w-[820px]
    public static let dp820: CGFloat = 820
    /// web: md:max-w-[848px]
    public static let dp848: CGFloat = 848
    /// web: max-w-[860px]
    public static let dp860: CGFloat = 860
    /// web: lg:max-w-[884px]
    public static let dp884: CGFloat = 884
    /// web: max-w-[900px], min-w-[900px]
    public static let dp900: CGFloat = 900
    /// web: md:max-w-[948px]
    public static let dp948: CGFloat = 948
    /// web: min-w-[1020px]
    public static let dp1020: CGFloat = 1020
    /// web: container
    public static let dp1024: CGFloat = 1024
    /// web: md:max-w-[1048px]
    public static let dp1048: CGFloat = 1048
    /// web: max-w-[1080px]
    public static let dp1080: CGFloat = 1080
    /// web: max-w-[1120px]
    public static let dp1120: CGFloat = 1120
    /// web: md:max-w-[1148px]
    public static let dp1148: CGFloat = 1148
    /// web: md:max-w-[1200px]
    public static let dp1200: CGFloat = 1200
    /// web: md:max-w-[1248px]
    public static let dp1248: CGFloat = 1248
    /// web: container
    public static let dp1280: CGFloat = 1280
    /// web: container
    public static let dp1440: CGFloat = 1440
    /// web: container
    public static let dp1536: CGFloat = 1536
    /// web: max-w-[1640px]
    public static let dp1640: CGFloat = 1640
    /// web: wide:max-w-[1664px]
    public static let dp1664: CGFloat = 1664
}

/// Offsets used for absolute positioning.
public enum BookweenPosition {
    /// web: -right-12
    public static let dpneg48: CGFloat = -48
    /// web: -left-10
    public static let dpneg40: CGFloat = -40
    /// web: -bottom-4
    public static let dpneg16: CGFloat = -16
    /// web: -top-2
    public static let dpneg8: CGFloat = -8
    /// web: -left-1.5, -top-1.5
    public static let dpneg6: CGFloat = -6
    /// web: -right-1, -top-1
    public static let dpneg4: CGFloat = -4
    /// web: -bottom-0.5, -right-0.5
    public static let dpneg2: CGFloat = -2
    /// web: bottom-0, inset-0, left-0, md:inset-0, md:right-0, right-0, +3 more
    public static let dp0: CGFloat = 0
    /// web: left-0.5, top-0.5
    public static let dp2: CGFloat = 2
    /// web: bottom-[6px], right-[6px], right-1.5, top-1.5
    public static let dp6: CGFloat = 6
    /// web: bottom-2, left-2, right-2, top-2
    public static let dp8: CGFloat = 8
    /// web: left-3, md:bottom-3, md:left-3, right-3, top-3
    public static let dp12: CGFloat = 12
    /// web: left-[14px], left-3.5, right-[14px], right-3.5
    public static let dp14: CGFloat = 14
    /// web: bottom-4, left-4, right-4, top-4
    public static let dp16: CGFloat = 16
    /// web: bottom-6, right-6
    public static let dp24: CGFloat = 24
    /// web: md:right-7
    public static let dp28: CGFloat = 28
    /// web: wide:top-8
    public static let dp32: CGFloat = 32
    /// web: md:right-10, top-10
    public static let dp40: CGFloat = 40
    /// web: top-12
    public static let dp48: CGFloat = 48
    /// web: lg:bottom-16
    public static let dp64: CGFloat = 64
    /// web: top-[72px]
    public static let dp72: CGFloat = 72
    /// web: bottom-nav, lg:left-20, lg:right-20, top-nav
    public static let dp80: CGFloat = 80
    /// web: md:top-[92px]
    public static let dp92: CGFloat = 92
    /// web: lg:left-24, lg:right-24, lg:top-24
    public static let dp96: CGFloat = 96
    /// web: min-[1180px]:top-[104px]
    public static let dp104: CGFloat = 104
}

/// Border widths in use.
public enum BookweenBorderWidth {
    /// web: border-0, border-b-0, last:border-0:last-child, last:border-b-0:last-child, lg:sr-only, md:border-0, +3 more
    public static let dp0: CGFloat = 0
    /// web: [&_.drawer-input]:border .drawer-input, border, border-b, border-r, border-t, md:border, +5 more
    public static let dp1: CGFloat = 1
    /// web: border-[1.5px], border-l-[1.5px]
    public static let dp1_5: CGFloat = 1.5
    /// web: border-2, border-l-2, md:border-l-2
    public static let dp2: CGFloat = 2
    /// web: border-l-[3px]
    public static let dp3: CGFloat = 3
    /// web: border-b-8
    public static let dp8: CGFloat = 8
}

/// Percentages of the parent. Not points — multiply a measured container size, or use .frame with a relative width.
public enum BookweenFraction {
    /// web: left-1/2, md:left-1/2, md:top-1/2, top-1/2
    public static let pct50: CGFloat = 0.5  // 50%
    /// web: w-[54%]
    public static let pct54: CGFloat = 0.54  // 54%
    /// web: w-[55%]
    public static let pct55: CGFloat = 0.55  // 55%
    /// web: w-[58%]
    public static let pct58: CGFloat = 0.58  // 58%
    /// web: w-[60%]
    public static let pct60: CGFloat = 0.6  // 60%
    /// web: size-[62%], size-[62%], w-[62%]
    public static let pct62: CGFloat = 0.62  // 62%
    /// web: size-[70%], size-[70%], w-[70%]
    public static let pct70: CGFloat = 0.7  // 70%
    /// web: w-[72%]
    public static let pct72: CGFloat = 0.72  // 72%
    /// web: max-w-[75%]
    public static let pct75: CGFloat = 0.75  // 75%
    /// web: w-[76%]
    public static let pct76: CGFloat = 0.76  // 76%
    /// web: [&_.drawer-input]:w-full .drawer-input, container, h-full, max-w-full, md:w-full, min-h-full, +5 more
    public static let pct100: CGFloat = 1  // 100%
}

/// Opacity values in use.
public enum BookweenOpacity {
    /// web: sm:opacity-0
    public static let pct0: Double = 0
    /// web: lg:opacity-[0.035]
    public static let o0_035: Double = 0.035
    /// web: lg:opacity-[0.04]
    public static let o0_04: Double = 0.04
    /// web: opacity-[0.05]
    public static let o0_05: Double = 0.05
    /// web: opacity-[0.06]
    public static let o0_06: Double = 0.06
    /// web: disabled:opacity-30:disabled
    public static let pct30: Double = 0.3
    /// web: disabled:opacity-40:disabled
    public static let pct40: Double = 0.4
    /// web: disabled:opacity-45:disabled
    public static let pct45: Double = 0.45
    /// web: disabled:opacity-50:disabled, opacity-50
    public static let pct50: Double = 0.5
    /// web: disabled:opacity-60:disabled, opacity-60
    public static let pct60: Double = 0.6
    /// web: active:opacity-70:active
    public static let pct70: Double = 0.7
    /// web: hover:opacity-80:hover, md:hover:opacity-80:hover
    public static let pct80: Double = 0.8
    /// web: hover:opacity-90:hover
    public static let pct90: Double = 0.9
    /// web: hover:opacity-95:hover
    public static let pct95: Double = 0.95
    /// web: opacity-100, sm:group-hover/comment:opacity-100:is(:where(.group/comment):hover *)
    public static let pct100: Double = 1
}

/// Stacking order.
public enum BookweenZIndex {
    /// web: z-10
    public static let z10: Double = 10
    /// web: wide:z-20, z-20
    public static let z20: Double = 20
    /// web: z-30
    public static let z30: Double = 30
    /// web: z-40, z-nav
    public static let z40: Double = 40
    /// web: z-50
    public static let z50: Double = 50
    /// web: z-[60], z-overlay
    public static let z60: Double = 60
    /// web: z-[80]
    public static let z80: Double = 80
    /// web: z-[90]
    public static let z90: Double = 90
    /// web: z-[100]
    public static let z100: Double = 100
    /// web: z-[110]
    public static let z110: Double = 110
    /// web: md:z-[120]
    public static let z120: Double = 120
    /// web: z-[130]
    public static let z130: Double = 130
    /// web: z-[200]
    public static let z200: Double = 200
    /// web: z-[220]
    public static let z220: Double = 220
    /// web: z-[230]
    public static let z230: Double = 230
    /// web: z-[240]
    public static let z240: Double = 240
}

/// Transition durations in seconds, as SwiftUI animations take them.
public enum BookweenDuration {
    /// web: sm:transition-opacity, transition, transition-all, transition-colors, transition-opacity, transition-transform
    public static let ms150: Double = 0.15
    /// web: duration-200
    public static let ms200: Double = 0.2
    /// web: duration-400
    public static let ms400: Double = 0.4
}

/// Timing functions, as unit-curve control points for Animation.timingCurve.
public enum BookweenEasing {
    /// web: ease-out
    public static func easeOut(_ duration: Double) -> Animation { .timingCurve(0, 0, 0.2, 1, duration: duration) }  // cubic-bezier(0, 0, 0.2, 1)
    /// web: sm:transition-opacity, transition, transition-all, transition-colors, transition-opacity, transition-transform
    public static func smTransitionOpacity(_ duration: Double) -> Animation { .timingCurve(0.4, 0, 0.2, 1, duration: duration) }  // cubic-bezier(0.4, 0, 0.2, 1)
}

/// CSS box-shadows, transcribed rather than converted.
/// ///
/// /// SwiftUI's .shadow(color:radius:x:y:) uses a Gaussian radius; CSS blur is
/// /// roughly twice that, so radius ≈ cssBlur / 2 is the usual approximation.
/// /// It is an approximation. These are listed so the choice is made knowingly.
public enum BookweenShadow {
    // 0 -10px 24px rgb(0 0 0/0.2)  — web: shadow-[0_-10px_24px_rgb(0_0_0/0.2)]
    // 0 -10px 28px rgb(0 0 0/0.35)  — web: shadow-[0_-10px_28px_rgb(0_0_0/0.35)]
    // 0 -12px 32px rgb(0 0 0/0.35)  — web: shadow-[0_-12px_32px_rgb(0_0_0/0.35)]
    // 0 -12px 32px rgb(0 0 0/0.5)  — web: shadow-[0_-12px_32px_rgb(0_0_0/0.5)]
    // 0 -1px 4px rgb(0 0 0/0.2)  — web: shadow-[0_-1px_4px_rgb(0_0_0/0.2)]
    // 0 -1px 6px rgb(0 0 0/0.35)  — web: shadow-[0_-1px_6px_rgb(0_0_0/0.35)]
    // 0 10px 12px rgba(15,107,87,0.2)  — web: shadow-[0_10px_12px_rgba(15,107,87,0.2)]
    // 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)  — web: shadow-lg
    // 0 10px 28px -10px rgb(0 0 0/0.25)  — web: shadow-[0_10px_28px_-10px_rgb(0_0_0/0.25)]
    // 0 10px 28px rgb(0 0 0/0.35)  — web: shadow-[0_10px_28px_rgb(0_0_0/0.35)]
    // 0 12px 12px rgb(0 0 0/0.4)  — web: shadow-[0_12px_12px_rgb(0_0_0/0.4)]
    // 0 12px 24px rgb(0 0 0/0.45)  — web: shadow-[0_12px_24px_rgb(0_0_0/0.45)]
    // 0 12px 32px rgb(0 0 0/0.4)  — web: shadow-[0_12px_32px_rgb(0_0_0/0.4)]
    // 0 12px 36px rgb(0 0 0/0.5)  — web: md:shadow-[0_12px_36px_rgb(0_0_0/0.5)]
    // 0 18px 40px -12px rgba(0,0,0,0.4)  — web: shadow-[0_18px_40px_-12px_rgba(0,0,0,0.4)]
    // 0 18px 40px rgb(0 0 0 / 0.18)  — web: shadow-card
    // 0 1px 2px rgb(0 0 0/0.4)  — web: shadow-[0_1px_2px_rgb(0_0_0/0.4)]
    // 0 1px 4px rgb(0 0 0/0.3)  — web: shadow-[0_1px_4px_rgb(0_0_0/0.3)]
    // 0 4px 24px rgb(0 0 0/0.5)  — web: shadow-[0_4px_24px_rgb(0_0_0/0.5)]
    // 0 8px 12px rgb(0 0 0/0.5)  — web: shadow-[0_8px_12px_rgb(0_0_0/0.5)]
    // 0 8px 32px rgb(0 0 0/0.5)  — web: shadow-[0_8px_32px_rgb(0_0_0/0.5)]
}

/// The four Google faces the site loads. Bundle these exact families.
public enum BookweenFont {
    /// Inter — css var --font-inter, subsets ["latin"], display swap (next/font's default)
    public static let inter = "Inter"
    /// Noto Sans Bengali — css var --font-bengali, subsets ["bengali"], display swap (next/font's default)
    public static let notoSansBengali = "Noto Sans Bengali"
    /// Noto Serif Bengali — css var --font-bengali-serif, subsets ["bengali"], display swap
    public static let notoSerifBengali = "Noto Serif Bengali"
    /// Source Serif 4 — css var --font-source-serif, subsets ["latin"], display swap
    public static let sourceSerif = "Source Serif 4"
}

// ── Values that depend on the layout, and cannot be constants ──────────
//
//   top: calc(100% + 10px)
//     web: md:top-[calc(100%+10px)], top-[calc(100%+10px)]
//     ios: GeometryReader — the container size minus the fixed part
//
//   top: calc(100% + 14px)
//     web: md:top-[calc(100%+14px)]
//     ios: GeometryReader — the container size minus the fixed part
//
//   top: calc(100% + 6px)
//     web: top-[calc(100%+6px)]
//     ios: GeometryReader — the container size minus the fixed part
//
//   bottom: calc(34px + env(safe-area-inset-bottom))
//     web: bottom-[calc(34px+env(safe-area-inset-bottom))]
//     ios: safeAreaInsets — .safeAreaPadding or the geometry proxy, not a constant
//
//   border-radius: calc(infinity * 1px)
//     web: rounded-full
//     ios: Capsule() (a fully rounded end, not a large radius)
//
//   max-height: calc(100dvh - 16px)
//     web: max-h-[calc(100dvh-16px)]
//     ios: GeometryReader — the container size minus the fixed part
//
//   max-height: calc(100vh - 128px)
//     web: min-[1180px]:max-h-[calc(100vh-128px)]
//     ios: GeometryReader — the container size minus the fixed part
//
//   height: calc(100vh - 80px)
//     web: h-[calc(100vh-var(--size-nav-height))], md:h-[calc(100vh-var(--size-nav-height))]
//     ios: GeometryReader — the container size minus the fixed part
//
//   max-width: calc(100vw - 2.5rem)
//     web: max-w-[calc(100vw-2.5rem)]
//     ios: GeometryReader — the container size minus the fixed part
//
//   max-width: calc(100vw - 2rem)
//     web: md:max-w-[calc(100vw-2rem)]
//     ios: GeometryReader — the container size minus the fixed part
//
//   max-width: calc(100vw - 4rem)
//     web: max-w-[calc(100vw-4rem)], md:max-w-[calc(100vw-4rem)]
//     ios: GeometryReader — the container size minus the fixed part
//
//   max-height: min(520px, calc(100dvh - 80px - 20px))
//     web: md:max-h-[min(520px,calc(100dvh-var(--size-nav-height)-20px))]
//     ios: GeometryReader — the container size minus the fixed part
//
//   padding-bottom: calc(10px + env(safe-area-inset-bottom))
//     web: pb-[calc(10px+env(safe-area-inset-bottom))]
//     ios: safeAreaInsets — .safeAreaPadding or the geometry proxy, not a constant
//
//   padding-bottom: calc(12px + env(safe-area-inset-bottom))
//     web: pb-[calc(12px+env(safe-area-inset-bottom))]
//     ios: safeAreaInsets — .safeAreaPadding or the geometry proxy, not a constant
//
//   padding-bottom: calc(24px + env(safe-area-inset-bottom))
//     web: pb-[calc(24px+env(safe-area-inset-bottom))]
//     ios: safeAreaInsets — .safeAreaPadding or the geometry proxy, not a constant
//
//   margin-inline: calc(50% - 50vw)
//     web: [margin-inline:calc(50%_-_50vw)]
//
//   padding-bottom: calc(58px + env(safe-area-inset-bottom))
//     web: pb-[calc(58px+env(safe-area-inset-bottom))]
//     ios: safeAreaInsets — .safeAreaPadding or the geometry proxy, not a constant
//

/// The article reading styles — .prose-editor in globals.css, rule by rule.
public enum BookweenProse {
    // .prose-editor
    //   caret-color: #0f6b57
    // .prose-editor p
    //   margin-bottom: 26px
    // .prose-editor h1
    //   font-size: 30px
    //   font-weight: 700
    //   line-height: 1.25
    //   letter-spacing: -0.01em
    //   color: #edeee9
    //   margin-top: 44px
    //   margin-bottom: 16px
    // .prose-editor h2
    //   font-size: 24px
    //   font-weight: 700
    //   line-height: 1.3
    //   letter-spacing: -0.01em
    //   color: #edeee9
    //   margin-top: 40px
    //   margin-bottom: 14px
    // .prose-editor h3
    //   font-size: 20px
    //   font-weight: 700
    //   line-height: 1.35
    //   color: #edeee9
    //   margin-top: 32px
    //   margin-bottom: 12px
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
    // .prose-editor li
    //   margin-bottom: 8px
    // .prose-editor ul
    //   list-style: disc
    // .prose-editor ol
    //   list-style: decimal
}
