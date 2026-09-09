package com.bookween.core.network

import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import kotlin.test.AfterTest
import kotlin.test.BeforeTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertTrue

/**
 * Driven against a REAL HTTP server.
 *
 * MockWebServer is a socket, not a stub: the request is serialised, sent, and
 * parsed by the same OkHttp the app ships. It is the layer where a mocked
 * client would prove only that the mock was configured the way the test
 * expected — and the bugs here are things like a Bengali slug never being
 * encoded, which a mock would happily accept.
 */
class HttpArticleSourceTest {

    private lateinit var server: MockWebServer

    private val realArticle: String =
        checkNotNull(javaClass.getResourceAsStream("/article-production.json")).reader().readText()

    @BeforeTest fun start() { server = MockWebServer().also { it.start() } }
    @AfterTest fun stop() { server.shutdown() }

    private fun source(token: () -> String? = { null }) =
        HttpArticleSource(baseUrl = server.url("/").toString(), token = token)

    @Test
    fun `a real article comes back parsed`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(realArticle))
        val result = source().article("some-slug")
        val found = assertIs<ArticleResult.Found>(result)
        assertEquals("মানুষের চোখ এড়ানো যায়, আল্লাহর দৃষ্টি নয়।", found.article.title)
        assertEquals(34, found.article.content.blocks.size)
    }

    @Test
    fun `a Bengali slug is percent-encoded, not sent raw`() = runTest {
        // The bug this exists for: Bookween's slugs ARE Bengali. Concatenated
        // into a URL unencoded, the request line carries raw UTF-8 and the
        // article is never found.
        server.enqueue(MockResponse().setResponseCode(200).setBody(realArticle))
        source().article("বাংলার-নদী")
        val line = server.takeRequest().requestLine
        assertTrue("%E0%A6" in line, "the slug was not percent-encoded: $line")
        assertTrue("বাংলার" !in line, "raw Bengali reached the request line: $line")
    }

    @Test
    fun `a space in a slug becomes %20, never a plus`() = runTest {
        // URLEncoder is form encoding: it writes "+" for a space, which is
        // wrong in a path segment and would 404.
        server.enqueue(MockResponse().setResponseCode(200).setBody(realArticle))
        source().article("two words")
        val line = server.takeRequest().requestLine
        assertTrue("two%20words" in line, "a space was encoded as a plus: $line")
    }

    @Test
    fun `no token means no Authorization header at all`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(realArticle))
        source().article("s")
        assertEquals(null, server.takeRequest().getHeader("Authorization"))
    }

    @Test
    fun `a token is presented as a bearer, the way the contract says`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(realArticle))
        source(token = { "abc123" }).article("s")
        assertEquals("Bearer abc123", server.takeRequest().getHeader("Authorization"))
    }

    @Test
    fun `the token is read at call time, not captured when the client was built`() = runTest {
        // A reader who signs in should not have to restart the app.
        var current: String? = null
        val client = source(token = { current })
        server.enqueue(MockResponse().setResponseCode(200).setBody(realArticle))
        client.article("s")
        assertEquals(null, server.takeRequest().getHeader("Authorization"))
        current = "later"
        server.enqueue(MockResponse().setResponseCode(200).setBody(realArticle))
        client.article("s")
        assertEquals("Bearer later", server.takeRequest().getHeader("Authorization"))
    }

    @Test
    fun `the three authentication states stay apart`() = runTest {
        // authentication.md: conflating these produces a loop the web does not
        // have. 401 means wipe the token; 403 means verify your email.
        for ((code, expected) in listOf(
            401 to ArticleResult.NotAuthenticated,
            403 to ArticleResult.NotVerified,
            404 to ArticleResult.NotFound,
        )) {
            server.enqueue(MockResponse().setResponseCode(code))
            assertEquals(expected, source().article("s"), "HTTP $code")
        }
    }

    @Test
    fun `a rate limit carries the server's own retry hint`() = runTest {
        server.enqueue(MockResponse().setResponseCode(429).setHeader("Retry-After", "30"))
        assertEquals(ArticleResult.RateLimited(30), source().article("s"))
    }

    @Test
    fun `a rate limit with no hint is still a rate limit`() = runTest {
        server.enqueue(MockResponse().setResponseCode(429))
        assertEquals(ArticleResult.RateLimited(null), source().article("s"))
    }

    @Test
    fun `a 500 is a failure, not an offline`() = runTest {
        // They read the same to a careless caller and mean opposite things:
        // one is worth retrying now, the other is the server's problem.
        server.enqueue(MockResponse().setResponseCode(500))
        assertIs<ArticleResult.Failed>(source().article("s"))
    }

    @Test
    fun `a dead connection is offline, not a failure`() = runTest {
        val dead = MockWebServer().also { it.start() }
        val url = dead.url("/").toString()
        dead.shutdown()
        assertIs<ArticleResult.Offline>(HttpArticleSource(baseUrl = url).article("s"))
    }

    @Test
    fun `a 200 that is not an article is a failure, not a blank screen`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"unexpected":true}"""))
        assertIs<ArticleResult.Failed>(source().article("s"))
    }

    @Test
    fun `a truncated body is a failure rather than half an article`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(realArticle.take(400)))
        assertIs<ArticleResult.Failed>(source().article("s"))
    }
}
