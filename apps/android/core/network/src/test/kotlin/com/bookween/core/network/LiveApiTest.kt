package com.bookween.core.network

import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertIs
import kotlin.test.assertTrue

/**
 * The real thing: bookween.com, over the internet, no fixture.
 *
 * Skipped unless `-Dbookween.live=1` is passed, so neither CI nor a laptop on a
 * train depends on the network to have a green build. Everything it checks is
 * covered offline by HttpArticleSourceTest against a local server; what this
 * adds is the one thing a local server cannot — that the shape the PRODUCTION
 * API sends today is the shape this client reads.
 *
 *   ./gradlew :core:network:test -Dbookween.live=1 --tests '*LiveApiTest*'
 *
 * Unauthenticated GETs only. It reads a published article and writes nothing.
 */
class LiveApiTest {

    private val live = System.getProperty("bookween.live") != null

    /**
     * A skip that SAYS it skipped.
     *
     * The first version returned quietly, so a run with the flag missing was
     * indistinguishable from a run that reached production and passed. A test
     * that cannot be told apart from a test that did not run is not a test.
     */
    private fun skipped(name: String): Boolean {
        if (!live) println("LIVE-SKIPPED: $name (pass -Dbookween.live=1 to run it)")
        return !live
    }

    @Test
    fun `a published article comes back from production and parses`() = runTest {
        if (skipped("published article")) return@runTest
        val source = HttpArticleSource(baseUrl = "https://bookween.com")
        val slug = "মানুষের-চোখ-এড়ানো-যায়-আল্লাহর-দৃষ্টি-নয়"
        val result = source.article(slug)
        val found = assertIs<ArticleResult.Found>(result, "production said: $result")
        assertTrue(found.article.title.isNotBlank(), "no title")
        assertTrue(found.article.content.blocks.isNotEmpty(), "no body")
        val bengali = found.article.title.count { it.code in 0x0980..0x09FE }
        assertTrue(bengali > 0, "the title came back without Bengali: ${found.article.title}")
        println("LIVE: ${found.article.title}")
        println("LIVE: ${found.article.content.blocks.size} blocks, ${found.article.readMinutes} min read")
    }

    @Test
    fun `an article that does not exist is NotFound, not a crash`() = runTest {
        if (skipped("missing article")) return@runTest
        val source = HttpArticleSource(baseUrl = "https://bookween.com")
        assertIs<ArticleResult.NotFound>(source.article("definitely-not-a-real-article-xyz"))
    }

    @Test
    fun `the home feed comes back from production and parses`() = runTest {
        if (skipped("feed page")) return@runTest
        val result = HttpFeedSource(baseUrl = "https://bookween.com").page(FeedCursor())
        val page = assertIs<FeedResult.Page>(result, "production said: $result")
        assertTrue(page.page.posts.isNotEmpty(), "the feed came back empty")
        assertTrue(page.page.posts.all { it.title.isNotBlank() }, "a card came back without a title")
        println("LIVE: feed ${page.page.posts.size} posts, hasMore=${page.page.hasMore}")
        println("LIVE: first card — ${page.page.posts.first().title.take(60)}")
    }
}
