package com.bookween.core.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Against a real feed page from bookween.com (2026-09-09): 15 posts, 23KB.
 */
class FeedParserTest {

    private val raw: String =
        checkNotNull(javaClass.getResourceAsStream("/feed-production.json")).reader().readText()

    private val page = checkNotNull(FeedParser.parse(raw))

    @Test
    fun `reads every card the server sent`() {
        assertEquals(15, page.posts.size)
        assertTrue(page.posts.all { it.title.isNotBlank() })
    }

    @Test
    fun `a card carries the ISO instant AND the site's own label`() {
        // This pair is the fix that went to production: `publishedAt` used to
        // be the formatted string on a card and the instant on the article
        // route. A client could not tell which it held.
        val post = page.posts.first()
        assertTrue(
            Regex("""^\d{4}-\d{2}-\d{2}T""").containsMatchIn(assertNotNull(post.publishedAt)),
            "publishedAt is not an ISO instant: ${post.publishedAt}",
        )
        assertNotNull(post.publishedShort)
        assertTrue(
            !Regex("""^\d{4}-\d{2}-\d{2}T""").containsMatchIn(post.publishedShort!!),
            "publishedShort looks like an instant: ${post.publishedShort}",
        )
    }

    @Test
    fun `stats are read out of their nested object`() {
        val post = page.posts.first { it.views > 0 || it.likes > 0 || it.comments > 0 }
        assertTrue(post.views >= 0 && post.likes >= 0 && post.comments >= 0)
    }

    @Test
    fun `a members-only card is marked`() {
        assertTrue(page.posts.any { it.membersOnly }, "no members-only post in the fixture to check")
    }

    @Test
    fun `hasMore is read, and absent means stop`() {
        // Defaulting to true would page a cache-backed client forever against a
        // server that stopped sending the field — the same shape of bug the
        // signed-out web feed had at its offset clamp.
        assertEquals(false, page.hasMore)
        assertEquals(true, assertNotNull(FeedParser.parse("""{"posts":[],"hasMore":true}""")).hasMore)
        assertEquals(false, assertNotNull(FeedParser.parse("""{"posts":[]}""")).hasMore)
    }

    @Test
    fun `one bad card does not cost the reader the whole feed`() {
        val mixed = FeedParser.parse(
            """{"posts":[{"title":"good"},{"no":"title"},null,42,{"title":"also good"}],"hasMore":false}""",
        )
        assertEquals(listOf("good", "also good"), assertNotNull(mixed).posts.map { it.title })
    }

    @Test
    fun `every malformed page parses to null rather than throwing`() {
        for (bad in listOf(null, "", "not json", "[]", "42", """{"posts":"nope"}""", """{"hasMore":true}""")) {
            assertNull(FeedParser.parse(bad), "expected null for: $bad")
        }
    }
}
