package com.bookween.core.model

import kotlin.random.Random
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/** The id the app invents, the counter under the title, and the publish rules. */
class WriteModelTest {

    @Test
    fun `a minted id has the shape of a uuid`() {
        val id = Uuid7.mint(millis = 1_757_000_000_000, random = Random(7))
        assertEquals(36, id.length)
        assertTrue(Uuid7.looksLikeUuid(id), id)
    }

    @Test
    fun `version 7 and the RFC variant are in the right nibbles`() {
        for (seed in 0 until 200) {
            val id = Uuid7.mint(millis = seed * 977L, random = Random(seed))
            assertEquals('7', id[14], "version nibble of $id")
            // Variant 0b10xx — one of 8, 9, a, b.
            assertTrue(id[19] in "89ab", "variant nibble of $id")
        }
    }

    @Test
    fun `the first six bytes are the millisecond, big-endian`() {
        val millis = 0x0123_4567_89ABL
        val id = Uuid7.mint(millis = millis, random = Random(1))
        // xxxxxxxx-xxxx-… — the timestamp fills the first 8 hex digits and
        // the next 4.
        assertEquals("01234567", id.substring(0, 8))
        assertEquals("89ab", id.substring(9, 13))
    }

    @Test
    fun `ids minted in order sort in order`() {
        // The whole reason for v7 over v4: the id IS the row's sort key.
        val early = Uuid7.mint(millis = 1_700_000_000_000, random = Random(99))
        val late = Uuid7.mint(millis = 1_700_000_000_001, random = Random(1))
        assertTrue(early < late, "$early should sort before $late")
    }

    @Test
    fun `two presses of Write never produce the same id`() {
        // The site mints a fresh id on every visit to /write; reusing one
        // would have a second article overwrite the first.
        val ids = (0 until 500).map { Uuid7.mint(millis = 1_757_000_000_000) }.toSet()
        assertEquals(500, ids.size)
    }

    @Test
    fun `looksLikeUuid rejects what a deep link might carry`() {
        assertFalse(Uuid7.looksLikeUuid(""))
        assertFalse(Uuid7.looksLikeUuid("../../etc/passwd"))
        assertFalse(Uuid7.looksLikeUuid("0198f0aa-0000-7000-8000-00000000000"))  // 35
        assertFalse(Uuid7.looksLikeUuid("0198f0aa00007000800000000000000z"))
    }

    @Test
    fun `the title counter is the site's line, with forty and not fifty`() {
        assertEquals("0/100 characters (minimum 40)", ArticleTitle.counter(0))
        assertEquals("41/100 characters (minimum 40)", ArticleTitle.counter(41))
        assertEquals(40, ArticleTitle.MIN_LENGTH)
        assertEquals(100, ArticleTitle.MAX_LENGTH)
    }

    @Test
    fun `the title is measured trimmed, the way the server measures it`() {
        val forty = "x".repeat(40)
        assertTrue(ArticleTitle.isPublishable(forty))
        assertTrue(ArticleTitle.isPublishable("   $forty   "))
        assertFalse(ArticleTitle.isPublishable("x".repeat(39)))
        assertFalse(ArticleTitle.isPublishable("x".repeat(101)))
    }

    @Test
    fun `a blank draft names every problem at once, in the server's order`() {
        val issues = PublishRules.issues(
            title = "",
            primaryCategory = null,
            topicTags = emptyList(),
            language = null,
            coverImageUrl = null,
            coverImageAlt = null,
        )
        assertEquals(
            listOf("editor", "category", "topics", "language"),
            issues.map { it.step },
        )
        assertEquals("Title length is out of range", issues[0].title)
        assertEquals(
            "A title must be between 40 and 100 characters (currently 0).",
            issues[0].detail,
        )
    }

    @Test
    fun `no cover means no alt-text problem`() {
        val issues = PublishRules.issues(
            title = "x".repeat(45),
            primaryCategory = "science",
            topicTags = listOf("climate"),
            language = "bengali",
            coverImageUrl = null,
            coverImageAlt = null,
        )
        assertEquals(emptyList(), issues)
    }

    @Test
    fun `a cover with a blank alt is a problem`() {
        val issues = PublishRules.issues(
            title = "x".repeat(45),
            primaryCategory = "science",
            topicTags = listOf("climate"),
            language = "bengali",
            coverImageUrl = "https://cdn.bookween.com/a.jpg",
            coverImageAlt = "   ",
        )
        assertEquals(listOf("cover"), issues.map { it.step })
        assertEquals("Cover alt text missing", issues.single().title)
    }

    @Test
    fun `a language LABEL is not a language, which is what the endpoint says`() {
        // The web's own sidebar only checks presence here and would call this
        // ready; the publish endpoint demands one of the sixteen ids, so a
        // draft carrying "English" is refused. This side agrees with the
        // endpoint rather than with the sidebar.
        val issues = PublishRules.issues(
            title = "x".repeat(45),
            primaryCategory = "science",
            topicTags = listOf("climate"),
            language = "English",
            coverImageUrl = null,
            coverImageAlt = null,
        )
        assertEquals(listOf("language"), issues.map { it.step })
    }

    @Test
    fun `the sixteen languages are the site's sixteen, in the site's order`() {
        assertEquals(16, Languages.ALL.size)
        assertEquals("bengali" to "বাংলা (Bengali)", Languages.ALL.first())
        assertEquals("indonesian" to "Bahasa Indonesia", Languages.ALL.last())
        assertEquals("বাংলা (Bengali)", Languages.label("bengali"))
        assertEquals(null, Languages.label("klingon"))
        assertFalse(Languages.isLanguageId(null))
    }
}
