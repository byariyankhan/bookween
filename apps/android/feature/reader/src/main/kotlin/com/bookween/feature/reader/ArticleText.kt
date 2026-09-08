package com.bookween.feature.reader

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import com.bookween.core.model.Mark
import com.bookween.core.model.ScriptRuns
import com.bookween.tokens.BookweenPalette

/**
 * Turning a parsed paragraph into text Compose can draw.
 *
 * Two things happen here and they are deliberately in one place, because doing
 * either without the other is wrong:
 *
 * 1. **The marks** the writer applied — bold, italic, a link — become spans.
 * 2. **The script split.** Every run of text is cut into Bengali and non-Bengali
 *    stretches, and each stretch is given its own family. Skip this and Bengali
 *    is drawn by whatever face the device substitutes, at different metrics,
 *    with nothing on screen saying so. See `ScriptRuns` for why Compose cannot
 *    do it for us.
 *
 * A link's href is attached as a string annotation under [LINK_TAG] rather than
 * being made clickable here: this module renders, and what a tap does is the
 * screen's decision.
 */
object ArticleText {

    const val LINK_TAG: String = "bookween:href"

    /**
     * Build the drawable text for one block.
     *
     * [pairing] is the surface's two faces — [BookweenFonts.Reading] for an
     * article, [BookweenFonts.Interface] for chrome.
     */
    fun build(
        content: List<Inline>,
        pairing: BookweenFonts.Pairing = BookweenFonts.Reading,
        baseWeight: FontWeight = FontWeight.W400,
    ): AnnotatedString = buildAnnotatedString(content, pairing, baseWeight)

    private fun buildAnnotatedString(
        content: List<Inline>,
        pairing: BookweenFonts.Pairing,
        baseWeight: FontWeight,
    ): AnnotatedString {
        val builder = AnnotatedString.Builder()
        for (inline in content) {
            val style = spanStyleFor(inline, baseWeight)
            val href = inline.link
            if (href != null) builder.pushStringAnnotation(LINK_TAG, href)
            // The split is per inline run, so a mark that starts mid-sentence
            // and a change of script that starts mid-word compose correctly:
            // each script stretch inherits this run's marks.
            for (run in ScriptRuns.split(inline.text)) {
                val family = when (run.script) {
                    ScriptRuns.Script.BENGALI -> pairing.bengali
                    ScriptRuns.Script.LATIN -> pairing.latin
                }
                builder.pushStyle(style.copy(fontFamily = family))
                builder.append(run.text)
                builder.pop()
            }
            if (href != null) builder.pop()
        }
        return builder.toAnnotatedString()
    }

    private fun spanStyleFor(inline: Inline, baseWeight: FontWeight): SpanStyle {
        val marks = inline.marks
        return SpanStyle(
            // Bold is the web's `font-bold`, which is 700. A heading that is
            // already 700 stays 700 rather than climbing to 800.
            fontWeight = if (Mark.BOLD in marks) FontWeight.W700 else baseWeight,
            fontStyle = if (Mark.ITALIC in marks) FontStyle.Italic else FontStyle.Normal,
            // The web draws a link in accent-bright with a permanent underline:
            // inside a paragraph, colour alone is not a link affordance. Strike
            // and underline can both apply, so they combine rather than
            // overwrite.
            textDecoration = decorationFor(marks),
            color = if (Mark.LINK in marks) BookweenPalette.accentBright else Color.Unspecified,
            fontFamily = FontFamily.Default,
        )
    }

    private fun decorationFor(marks: Set<Mark>): TextDecoration? {
        val lines = buildList {
            if (Mark.UNDERLINE in marks || Mark.LINK in marks) add(TextDecoration.Underline)
            if (Mark.STRIKE in marks) add(TextDecoration.LineThrough)
        }
        return when (lines.size) {
            0 -> null
            1 -> lines.single()
            else -> TextDecoration.combine(lines)
        }
    }
}
