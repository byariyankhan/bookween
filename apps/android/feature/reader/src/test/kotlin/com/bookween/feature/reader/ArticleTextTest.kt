package com.bookween.feature.reader

import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import com.bookween.core.model.Mark
import com.bookween.tokens.BookweenPalette
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/**
 * The rule under test: no Bengali character is ever handed to a Latin face.
 *
 * Everything else here — a bold run, a link's colour — is ordinary. That one is
 * not: get it wrong and the app still draws something, in a font the device
 * picked, at metrics that do not match the site, and nothing says so.
 */
class ArticleTextTest {

    private fun familyAt(text: androidx.compose.ui.text.AnnotatedString, index: Int) =
        text.spanStyles.filter { index >= it.start && index < it.end }
            .mapNotNull { it.item.fontFamily }
            .lastOrNull()

    @Test
    fun `Bengali goes to the Bengali face and Latin to the Latin one`() {
        val built = ArticleText.build(listOf(Inline("নদী Padma বড়")))
        assertEquals("নদী Padma বড়", built.text)
        assertEquals(BookweenFonts.NotoSerifBengali, familyAt(built, 0), "Bengali did not get the Bengali face")
        val latinAt = built.text.indexOf("Padma")
        assertEquals(BookweenFonts.SourceSerif4, familyAt(built, latinAt), "Latin did not get the Latin face")
    }

    @Test
    fun `every Bengali character in a mixed paragraph is on the Bengali face`() {
        // The invariant stated directly, over the whole string rather than at
        // two sampled indices.
        val text = "পদ্মা নদী বাংলাদেশের (Bangladesh) সবচেয়ে বড় নদী, দৈর্ঘ্য 120 কিলোমিটার।"
        val built = ArticleText.build(listOf(Inline(text)))
        var i = 0
        while (i < built.text.length) {
            val cp = built.text.codePointAt(i)
            if (cp in 0x0980..0x09FE) {
                assertEquals(BookweenFonts.NotoSerifBengali, familyAt(built, i),
                    "U+%04X was handed to the wrong face".format(cp))
            }
            i += Character.charCount(cp)
        }
    }

    @Test
    fun `the interface pairing uses the sans faces, not the reading ones`() {
        val built = ArticleText.build(listOf(Inline("নদী Padma")), pairing = BookweenFonts.Interface)
        assertEquals(BookweenFonts.NotoSansBengali, familyAt(built, 0))
        assertEquals(BookweenFonts.Inter, familyAt(built, built.text.indexOf("Padma")))
    }

    @Test
    fun `a bold run is 700, which is what the web's font-bold is`() {
        val built = ArticleText.build(
            listOf(Inline("plain "), Inline("loud", marks = setOf(Mark.BOLD))),
        )
        val boldAt = built.text.indexOf("loud")
        val weights = built.spanStyles.filter { boldAt >= it.start && boldAt < it.end }.mapNotNull { it.item.fontWeight }
        assertTrue(FontWeight.W700 in weights, "bold did not reach 700: $weights")
    }

    @Test
    fun `bold inside a heading does not climb past the heading's own weight`() {
        // A heading is already 700. `font-bold` on part of it is still 700 on
        // the web, not 800.
        val built = ArticleText.build(
            listOf(Inline("head", marks = setOf(Mark.BOLD))),
            baseWeight = FontWeight.W700,
        )
        val weights = built.spanStyles.mapNotNull { it.item.fontWeight }.toSet()
        assertEquals(setOf(FontWeight.W700), weights)
    }

    @Test
    fun `italic is carried through`() {
        val built = ArticleText.build(listOf(Inline("slanted", marks = setOf(Mark.ITALIC))))
        assertTrue(built.spanStyles.any { it.item.fontStyle == FontStyle.Italic })
    }

    @Test
    fun `a link is underlined, coloured and carries its href`() {
        // The web underlines links inside prose permanently: colour alone is
        // not a link affordance in a paragraph.
        val built = ArticleText.build(
            listOf(Inline("here", marks = setOf(Mark.LINK), link = "https://bookween.com/about")),
        )
        val styles = built.spanStyles.map { it.item }
        assertTrue(styles.any { it.textDecoration == TextDecoration.Underline }, "no underline")
        assertTrue(styles.any { it.color == BookweenPalette.accentBright }, "not the accent colour")
        val annotation = built.getStringAnnotations(ArticleText.LINK_TAG, 0, built.text.length).firstOrNull()
        assertNotNull(annotation, "the href was not attached")
        assertEquals("https://bookween.com/about", annotation.item)
    }

    @Test
    fun `a struck-through link keeps both decorations`() {
        val built = ArticleText.build(
            listOf(Inline("gone", marks = setOf(Mark.LINK, Mark.STRIKE), link = "https://x.test")),
        )
        val decoration = built.spanStyles.mapNotNull { it.item.textDecoration }.firstOrNull()
        assertNotNull(decoration)
        assertTrue(decoration.contains(TextDecoration.Underline), "lost the underline")
        assertTrue(decoration.contains(TextDecoration.LineThrough), "lost the strike")
    }

    @Test
    fun `marks survive a script change inside the same run`() {
        // A bold run that starts in Bengali and ends in Latin must stay bold
        // across the split — the split is about the face, not the styling.
        val built = ArticleText.build(listOf(Inline("বড় Padma", marks = setOf(Mark.BOLD))))
        var i = 0
        while (i < built.text.length) {
            if (!built.text[i].isWhitespace()) {
                val weights = built.spanStyles.filter { i >= it.start && i < it.end }.mapNotNull { it.item.fontWeight }
                assertTrue(FontWeight.W700 in weights, "bold was lost at index $i ('${built.text[i]}')")
            }
            i += 1
        }
    }

    @Test
    fun `the text is never altered, only annotated`() {
        for (sample in listOf("", "hello", "বাংলা", "নদী (Padma) — 42", "র‍্য", "a😀b")) {
            assertEquals(sample, ArticleText.build(listOf(Inline(sample))).text)
        }
    }
}
