package com.bookween.core.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Tested against a REAL response.
 *
 * `article-production.json` is a genuine article, fetched from
 * bookween.com/api/v1/articles on 2026-09-09 — 23KB, 34 top-level blocks and
 * 10,439 Bengali codepoints. Testing the parser against a response someone
 * hand-wrote only proves it can read what its author imagined; this proves it
 * can read what the server actually sends, and it fails if the server's shape
 * moves.
 */
class ArticleParserTest {

    private val raw: String =
        checkNotNull(javaClass.getResourceAsStream("/article-production.json")) {
            "the production fixture is missing"
        }.reader().readText()

    private val article = checkNotNull(ArticleParser.parse(raw))

    @Test
    fun `reads a real article's own fields`() {
        assertEquals("মানুষের চোখ এড়ানো যায়, আল্লাহর দৃষ্টি নয়।", article.title)
        assertEquals("Chowdhury Imtiaz", article.authorName)
        assertEquals("2026-08-31T05:00:57.609Z", article.publishedAt)
        assertEquals("August 31, 2026", article.publishedDate)
        assertEquals(9, article.readMinutes)
        assertEquals(13, article.viewCount)
        assertNotNull(article.coverImageUrl)
        assertEquals(false, article.isMembersOnly)
    }

    @Test
    fun `reads the whole body, not the first few blocks`() {
        assertEquals(34, article.content.blocks.size)
    }

    @Test
    fun `the body is Bengali and reaches the parser intact`() {
        val text = article.content.blocks.filterIsInstance<TiptapNode.Paragraph>()
            .flatMap { it.content }.joinToString("") { it.text }
        val bengali = text.count { it.code in 0x0980..0x09FE }
        assertTrue(bengali > 5000, "only $bengali Bengali codepoints survived the parse")
    }

    @Test
    fun `a null credit stays null rather than becoming the string null`() {
        // The response really does send coverImageCredit: null for this
        // article, and "null" printed under a photograph is the kind of thing
        // that ships.
        assertNull(article.coverImageCredit)
    }

    @Test
    fun `paywall is read by presence, because it is an object and not a flag`() {
        // `paywall` is an object when a reader is locked out and null when they
        // are not. Reading it as a boolean would be false forever.
        assertEquals(false, article.paywalled)
        val locked = ArticleParser.parse(
            """{"title":"t","paywall":{"reason":"members"},"content":{"type":"doc","content":[]}}""",
        )
        assertEquals(true, assertNotNull(locked).paywalled)
    }

    @Test
    fun `an article with no title is not an article`() {
        assertNull(ArticleParser.parse("""{"content":{"type":"doc","content":[]}}"""))
    }

    @Test
    fun `every malformed response parses to null rather than throwing`() {
        for (bad in listOf(null, "", "   ", "not json", "[]", "42", "null", """{"title":42}""",
                           """{"title":"t","author":"a string"}""",
                           """{"title":"t","readMinutes":"nine"}""",
                           """{"title":"t","content":"not a doc"}""")) {
            // Either null or a usable object; never an exception.
            val parsed = ArticleParser.parse(bad)
            if (parsed != null) assertIs<String>(parsed.title)
        }
    }

    @Test
    fun `a response missing everything optional still yields a readable article`() {
        val minimal = assertNotNull(ArticleParser.parse("""{"title":"শুধু শিরোনাম"}"""))
        assertEquals("শুধু শিরোনাম", minimal.title)
        assertEquals("", minimal.authorName)
        assertEquals(TiptapDocument.EMPTY, minimal.content)
        assertNull(minimal.readMinutes)
    }
}
