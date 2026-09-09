package com.bookween.feature.reader

import kotlin.test.Test
import kotlin.test.assertEquals

/** Plain JVM — no Android needed, so these cost nothing. */
class ArticleMetaTest {

    @Test
    fun `counts read exactly the way the article page writes them`() {
        // Checked against article-reading.tsx rather than invented. A first
        // pass at this guessed lowercase k, trimmed the ".0", and added a
        // millions branch the article page does not have — all three wrong.
        assertEquals("0", formatCount(0))
        assertEquals("999", formatCount(999))
        assertEquals("1.0K", formatCount(1000))
        assertEquals("1.2K", formatCount(1200))
        // toFixed rounds half away from zero; Kotlin's "%.1f" rounds half to
        // even and would say 1.2K here.
        assertEquals("1.3K", formatCount(1250))
        assertEquals("10K", formatCount(10_000))
        assertEquals("12K", formatCount(12_000))
        // No millions branch on the article page, so a million views is 1000K.
        assertEquals("1000K", formatCount(1_000_000))
    }

    @Test
    fun `initials take the first codepoint, not the first char`() {
        assertEquals("AK", initialsOf("Ariyan Khan"))
        assertEquals("A", initialsOf("Ariyan"))
        assertEquals("", initialsOf("   "))
        assertEquals("AK", initialsOf("  Ariyan   Khan  "))
    }

    @Test
    fun `a name beginning with an astral character is not cut in half`() {
        // `name.first()` would take the high surrogate alone and draw a broken
        // glyph. Bengali is BMP, but a display name is whatever someone typed.
        val initials = initialsOf("😀 Khan")
        assertEquals("😀K", initials)
        assertEquals(false, initials.first().isHighSurrogate() && initials.length == 1)
    }

    @Test
    fun `a Bengali name keeps its own letters`() {
        // খান begins with খ, not ক — the first version of this test said "আক",
        // which was my mistake and not the code's.
        assertEquals("আখ", initialsOf("আরিয়ান খান"))
    }
}
