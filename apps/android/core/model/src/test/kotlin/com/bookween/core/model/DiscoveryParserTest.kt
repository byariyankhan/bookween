package com.bookween.core.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** Against real responses from bookween.com (2026-09-09). */
class DiscoveryParserTest {

    private fun fixture(name: String) =
        checkNotNull(javaClass.getResourceAsStream("/$name")).reader().readText()

    @Test
    fun `search reads its articles, which it calls something else`() {
        // The trap: search sends the cards under `articles`, the feed under
        // `posts`. Reading a search response with the feed's own entry point
        // returns NOTHING, silently — an empty result page that looks like a
        // search that found nothing.
        val results = assertNotNull(DiscoveryParser.search(fixture("search-production.json")))
        assertEquals(1, results.articles.size)
        assertTrue(results.articles.first().title.isNotBlank())
    }

    @Test
    fun `a search that found nothing is empty, not null`() {
        val empty = assertNotNull(DiscoveryParser.search("""{"articles":[],"writers":[]}"""))
        assertEquals(0, empty.articles.size)
        assertEquals(0, empty.writers.size)
    }

    @Test
    fun `writers are read when there are any`() {
        val results = assertNotNull(
            DiscoveryParser.search(
                """{"articles":[],"writers":[{"id":"w1","name":"Ariyan Khan","code":"ariyankhan","followers":12,"articles":3}]}""",
            ),
        )
        val writer = results.writers.single()
        assertEquals("Ariyan Khan", writer.name)
        assertEquals("ariyankhan", writer.code)
        assertEquals(12, writer.followers)
    }

    @Test
    fun `the taxonomy lists both kinds`() {
        val taxonomy = assertNotNull(DiscoveryParser.taxonomy(fixture("taxonomy-production.json")))
        assertTrue(taxonomy.categories.size >= 10, "only ${taxonomy.categories.size} categories")
        assertTrue(taxonomy.topics.isNotEmpty())
        assertTrue(taxonomy.categories.any { it.slug == "society-culture" && it.label == "Society & Culture" })
    }

    @Test
    fun `a hub reads its label, its posts and the topics inside it`() {
        val hub = assertNotNull(DiscoveryParser.hub(fixture("hub-production.json")))
        assertEquals("category", hub.kind)
        assertEquals("technology", hub.slug)
        assertTrue(hub.label.isNotBlank())
        assertTrue(hub.topics.isNotEmpty(), "a category should carry its topics")
        assertEquals(hub.total, hub.posts.size)
    }

    @Test
    fun `a topic hub carries where it sits`() {
        val hub = assertNotNull(
            DiscoveryParser.hub(
                """{"kind":"topic","slug":"sports","label":"Sport","parentSlug":"society-culture",
                    "parentLabel":"Society & Culture","posts":[],"total":0,"page":1,"pageCount":1}""",
            ),
        )
        assertEquals("society-culture", hub.parentSlug)
        assertEquals("Society & Culture", hub.parentLabel)
    }

    @Test
    fun `a hub with no label falls back to its slug rather than showing nothing`() {
        val hub = assertNotNull(DiscoveryParser.hub("""{"kind":"category","slug":"history"}"""))
        assertEquals("history", hub.label)
        assertEquals(1, hub.page)
        assertEquals(1, hub.pageCount)
    }

    @Test
    fun `every malformed response is null rather than a throw`() {
        for (bad in listOf(null, "", "not json", "[]", "42", """{"nope":1}""")) {
            assertNull(DiscoveryParser.taxonomy(bad), "taxonomy: $bad")
            assertNull(DiscoveryParser.hub(bad), "hub: $bad")
        }
        // Search is more forgiving on purpose: a response with neither array is
        // an empty search, and an empty result screen is a fair answer.
        assertNull(DiscoveryParser.search("not json"))
    }
}
