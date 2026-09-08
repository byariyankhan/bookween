package com.bookween.core.design

import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight

/**
 * The four faces bookween.com loads, bundled and paired the way the site pairs
 * them.
 *
 * ## Two families per surface, not one
 *
 * The web declares stacks: `--font-sans` is Inter then Noto Sans Bengali, and
 * `--font-serif` is Source Serif 4 then Noto Serif Bengali. CSS resolves those
 * per glyph, so a Bengali article is drawn by the Noto face one codepoint at a
 * time with nothing in the markup saying so.
 *
 * Compose cannot do that, and the construction that looks like it can —
 * `FontFamily(Font(latin), Font(bengali))` — is a weight/style match list that
 * resolves to exactly ONE typeface. So the pairing is kept explicit here, and
 * the choice between the two is made per script run at the point the text is
 * built (see `ScriptRuns` in :core:model). These are four separate families on
 * purpose; nothing should ever concatenate them into one.
 *
 * ## Why five static files per family
 *
 * The web loads variable fonts. Bundling one variable file per family would
 * need `FontVariation.Settings`, which is still `@ExperimentalTextApi` in this
 * Compose BOM, and — worse — a variable file declares `usWeightClass` 400 no
 * matter which instance is asked for, so Android's own synthesis stacks a FAKE
 * bold on top of the varied instance at 600 and above.
 *
 * These are Google's own static instances, one per weight, and each was checked
 * to declare the weight it is named for. Verified across all twenty files: zero
 * mismatches, so nothing is ever synthesised.
 *
 * The five weights are exactly the ones the compiled CSS uses — see
 * `BookweenFontWeight` in the generated tokens. No others are bundled, because
 * a weight the site never sets is bytes a reader on mobile data pays for.
 *
 * ## Subsetting
 *
 * Each file is cut to the same unicode range the site's own `next/font` subset
 * uses, which halves them (4.5 MB to 2.3 MB). The Bengali faces additionally
 * keep Basic Latin — that is not padding: `ScriptRuns` attaches neutrals
 * (spaces, ASCII punctuation, digits) to the run around them, so a Bengali run
 * genuinely contains ASCII and the Bengali face is genuinely asked to draw it.
 *
 * `tools/verify-fonts.mjs` renders both the originals and the subsets in a real
 * browser and compares advances: every conjunct — ya-phala with an explicit
 * joiner, reph, stacked clusters, Bengali digits — matches to the pixel.
 */
object BookweenFonts {

    /** Interface text: nav, cards, buttons, forms. The web's `--font-sans`. */
    val Inter: FontFamily = FontFamily(
        Font(R.font.inter_400, FontWeight.W400),
        Font(R.font.inter_500, FontWeight.W500),
        Font(R.font.inter_600, FontWeight.W600),
        Font(R.font.inter_700, FontWeight.W700),
        Font(R.font.inter_800, FontWeight.W800),
    )

    /** Bengali on an interface surface. Paired with [Inter], never merged into it. */
    val NotoSansBengali: FontFamily = FontFamily(
        Font(R.font.noto_sans_bengali_400, FontWeight.W400),
        Font(R.font.noto_sans_bengali_500, FontWeight.W500),
        Font(R.font.noto_sans_bengali_600, FontWeight.W600),
        Font(R.font.noto_sans_bengali_700, FontWeight.W700),
        Font(R.font.noto_sans_bengali_800, FontWeight.W800),
    )

    /**
     * The reading face: article titles and body. The web's `--font-serif`.
     *
     * A serif body is the strongest typographic signal for "this is something
     * to read, not an app screen", and it is the reason Bookween chose one.
     */
    val SourceSerif4: FontFamily = FontFamily(
        Font(R.font.source_serif_4_400, FontWeight.W400),
        Font(R.font.source_serif_4_500, FontWeight.W500),
        Font(R.font.source_serif_4_600, FontWeight.W600),
        Font(R.font.source_serif_4_700, FontWeight.W700),
        Font(R.font.source_serif_4_800, FontWeight.W800),
    )

    /**
     * Bengali on the reading surface.
     *
     * Bengali has no serif/sans split the way Latin does, but Noto's serif cut
     * carries the same slightly more formal feel — and a Bengali article gets
     * the reading treatment rather than falling back to the sans while the
     * English ones get the serif.
     */
    val NotoSerifBengali: FontFamily = FontFamily(
        Font(R.font.noto_serif_bengali_400, FontWeight.W400),
        Font(R.font.noto_serif_bengali_500, FontWeight.W500),
        Font(R.font.noto_serif_bengali_600, FontWeight.W600),
        Font(R.font.noto_serif_bengali_700, FontWeight.W700),
        Font(R.font.noto_serif_bengali_800, FontWeight.W800),
    )

    /** The two faces one surface draws with: Latin first, Bengali beside it. */
    data class Pairing(val latin: FontFamily, val bengali: FontFamily)

    /** `--font-serif`: article titles and body. */
    val Reading = Pairing(latin = SourceSerif4, bengali = NotoSerifBengali)

    /** `--font-sans`: everything that is interface. */
    val Interface = Pairing(latin = Inter, bengali = NotoSansBengali)
}
