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

class HttpDiscoverySourceTest {

    private lateinit var server: MockWebServer
    private fun fixture(name: String) =
        checkNotNull(javaClass.getResourceAsStream("/$name")).reader().readText()

    @BeforeTest fun start() { server = MockWebServer().also { it.start() } }
    @AfterTest fun stop() { server.shutdown() }

    private fun source() = HttpDiscoverySource(baseUrl = server.url("/").toString())

    @Test
    fun `a search comes back parsed`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(fixture("search-production.json")))
        val found = assertIs<SearchResult.Found>(source().search("video"))
        assertEquals(1, found.results.articles.size)
    }

    @Test
    fun `a Bengali query is encoded, because most queries here will be Bengali`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(fixture("search-production.json")))
        source().search("নদী")
        val line = server.takeRequest().requestLine
        assertTrue("%E0%A6" in line, "the query was not encoded: $line")
        assertTrue("নদী" !in line, "raw Bengali reached the request line: $line")
    }

    @Test
    fun `a space in a query is %20, never a plus`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(fixture("search-production.json")))
        source().search("two words")
        assertTrue("two%20words" in server.takeRequest().requestLine)
    }

    @Test
    fun `the taxonomy comes back parsed`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(fixture("taxonomy-production.json")))
        val found = assertIs<TaxonomyResult.Found>(source().taxonomy())
        assertTrue(found.taxonomy.categories.isNotEmpty())
    }

    @Test
    fun `a hub is asked for by kind and slug, with its page`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(fixture("hub-production.json")))
        assertIs<HubResult.Found>(source().hub("category", "technology", page = 2))
        assertEquals("/api/v1/taxonomy/category/technology?page=2", server.takeRequest().path)
    }

    @Test
    fun `a Bengali slug in a hub path is encoded too`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody(fixture("hub-production.json")))
        source().hub("category", "সমাজ")
        assertTrue("%E0%A6" in server.takeRequest().path.orEmpty())
    }

    @Test
    fun `an unknown hub is NotFound, not a failure`() = runTest {
        // They read the same to a careless caller: one says "this category does
        // not exist" and the other "something went wrong".
        server.enqueue(MockResponse().setResponseCode(404))
        assertEquals(HubResult.NotFound, source().hub("category", "nope"))
    }

    @Test
    fun `a dead connection is offline everywhere`() = runTest {
        val dead = MockWebServer().also { it.start() }
        val url = dead.url("/").toString()
        dead.shutdown()
        val source = HttpDiscoverySource(baseUrl = url)
        assertIs<SearchResult.Offline>(source.search("x"))
        assertIs<TaxonomyResult.Offline>(source.taxonomy())
        assertIs<HubResult.Offline>(source.hub("category", "x"))
    }

    @Test
    fun `a 200 that is not the right shape is a failure, not an empty screen`() = runTest {
        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"unexpected":true}"""))
        assertIs<TaxonomyResult.Failed>(source().taxonomy())
        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"unexpected":true}"""))
        assertIs<HubResult.Failed>(source().hub("category", "x"))
    }
}
