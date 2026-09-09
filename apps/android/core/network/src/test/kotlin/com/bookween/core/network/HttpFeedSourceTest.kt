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

class HttpFeedSourceTest {

    private lateinit var server: MockWebServer
    private val realFeed: String =
        checkNotNull(javaClass.getResourceAsStream("/feed-production.json")).reader().readText()

    @BeforeTest fun start() { server = MockWebServer().also { it.start() } }
    @AfterTest fun stop() { server.shutdown() }

    private fun source(token: () -> String? = { null }) =
        HttpFeedSource(baseUrl = server.url("/").toString(), token = token)

    @Test
    fun `a real feed page comes back parsed`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(realFeed))
        val result = assertIs<FeedResult.Page>(source().page(FeedCursor()))
        assertEquals(15, result.page.posts.size)
    }

    @Test
    fun `the feed is asked for with POST, because a cursor does not fit in a URL`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(realFeed))
        source().page(FeedCursor())
        val request = server.takeRequest()
        assertEquals("POST", request.method)
        assertEquals("/api/feed/page", request.path)
    }

    @Test
    fun `a guest's cursor sends an offset`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(realFeed))
        source().page(FeedCursor(offset = 24))
        assertTrue("\"offset\":24" in server.takeRequest().body.readUtf8())
    }

    @Test
    fun `a signed-in reader's cursor sends the ids already shown`() = runTest {
        // Their ranking is personal and moves as they read, so an offset would
        // drift between pages. This is the difference the cursor type exists
        // for.
        server.enqueue(MockResponse().setResponseCode(200).setBody(realFeed))
        source().page(FeedCursor(excludeIds = listOf("a1", "b2")))
        val body = server.takeRequest().body.readUtf8()
        assertTrue("\"excludeIds\":[\"a1\",\"b2\"]" in body, "body was: $body")
    }

    @Test
    fun `the cursor knows when the server has stopped advancing`() {
        // A client should not depend on a server remembering to say stop.
        assertEquals(false, FeedCursor(offset = 0).exhausted)
        assertEquals(false, FeedCursor(offset = 479).exhausted)
        assertEquals(true, FeedCursor(offset = 480).exhausted)
        assertEquals(true, FeedCursor(excludeIds = List(480) { "$it" }).exhausted)
    }

    @Test
    fun `a rate limit and an offline stay apart`() = runTest {
        server.enqueue(MockResponse().setResponseCode(429).setHeader("Retry-After", "15"))
        assertEquals(FeedResult.RateLimited(15), source().page(FeedCursor()))
        val dead = MockWebServer().also { it.start() }
        val url = dead.url("/").toString()
        dead.shutdown()
        assertIs<FeedResult.Offline>(HttpFeedSource(baseUrl = url).page(FeedCursor()))
    }

    @Test
    fun `a 200 that is not a feed is a failure, not an empty feed`() = runTest {
        // An empty feed and a broken response look identical to a reader unless
        // the client tells them apart.
        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"unexpected":true}"""))
        assertIs<FeedResult.Failed>(source().page(FeedCursor()))
    }

    @Test
    fun `a token is presented as a bearer`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(realFeed))
        source(token = { "t0k" }).page(FeedCursor())
        assertEquals("Bearer t0k", server.takeRequest().getHeader("Authorization"))
    }
}
