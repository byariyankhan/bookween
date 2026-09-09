package com.bookween.feature.discover

import com.bookween.core.model.SearchResultsDto
import com.bookween.core.network.SearchResult
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * The debounce, in virtual time.
 *
 * Every assertion here is about what reaches the NETWORK, not about what the
 * screen draws. A search box that fires a request per keystroke still looks
 * right on a phone; it is only wrong on the server's rate limiter and in the
 * one frame where an early answer overwrites a later one.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class SearchAfterPauseTest {

    private class Recorder(
        private val answer: (String) -> SearchResult = { SearchResult.Found(SearchResultsDto(emptyList(), emptyList())) },
    ) : FakeDiscoverySource() {
        val queries = mutableListOf<String>()
        override suspend fun search(query: String): SearchResult {
            queries += query
            return answer(query)
        }
    }

    @Test
    fun `a query abandoned mid-pause never reaches the network`() = runTest {
        val source = Recorder()
        val job = launch { searchAfterPause(source, "নদী") }

        advanceTimeBy(SEARCH_DEBOUNCE_MILLIS - 1)
        runCurrent()
        assertEquals(emptyList(), source.queries, "the request went out before the pause was over")

        job.cancel()
        advanceTimeBy(SEARCH_DEBOUNCE_MILLIS)
        runCurrent()
        assertEquals(emptyList(), source.queries, "a cancelled query still reached the network")
    }

    @Test
    fun `typing a three-letter word is one request, for the whole word`() = runTest {
        val source = Recorder()

        // What a reader typing "নদী" actually produces: a coroutine per
        // keystroke, each cancelled by the next.
        for (prefix in listOf("ন", "নদ")) {
            val job = launch { searchAfterPause(source, prefix) }
            advanceTimeBy(100)
            runCurrent()
            job.cancel()
        }
        launch { searchAfterPause(source, "নদী") }
        advanceTimeBy(SEARCH_DEBOUNCE_MILLIS + 1)
        runCurrent()

        assertEquals(listOf("নদী"), source.queries)
    }

    @Test
    fun `the query is trimmed before it is sent`() = runTest {
        val source = Recorder()
        launch { searchAfterPause(source, "  নদী  ") }
        advanceTimeBy(SEARCH_DEBOUNCE_MILLIS + 1)
        runCurrent()

        assertEquals(listOf("নদী"), source.queries)
    }

    @Test
    fun `a blank query asks nothing, waits for nothing, and is not a search`() = runTest {
        val source = Recorder()
        // No launch and no time advanced: whitespace must return without ever
        // reaching the delay, or clearing the box would leave the screen
        // saying "no results" for a third of a second.
        val state = searchAfterPause(source, "   ")

        assertEquals(emptyList(), source.queries)
        assertEquals(emptyList(), state.articles)
        assertFalse(state.searched, "an untouched box must not claim a search happened")
    }

    @Test
    fun `a search that failed says nothing matched rather than keeping the last results`() = runTest {
        val source = Recorder { SearchResult.Offline("no connection") }
        var state: SearchState? = null
        launch { state = searchAfterPause(source, "নদী") }
        advanceTimeBy(SEARCH_DEBOUNCE_MILLIS + 1)
        runCurrent()

        assertEquals(emptyList(), state?.articles)
        assertTrue(state?.searched == true)
    }

    @Test
    fun `what the server found is what the screen gets`() = runTest {
        val found = SearchResultsDto(articles = listOf(preview("nodi", "নদীর কথা")), writers = emptyList())
        val source = Recorder { SearchResult.Found(found) }
        var state: SearchState? = null
        launch { state = searchAfterPause(source, "নদী") }
        advanceTimeBy(SEARCH_DEBOUNCE_MILLIS + 1)
        runCurrent()

        assertEquals(listOf("নদীর কথা"), state?.articles?.map { it.title })
        assertTrue(state?.searched == true)
    }

    /**
     * Both halves of the answer. The writers were parsed and carried the whole
     * way to the screen and then dropped on the floor — for months the search
     * box offered to find writers and could not.
     */
    @Test
    fun `the writers the server found are carried too, not only the articles`() = runTest {
        val found = SearchResultsDto(
            articles = listOf(preview("nodi", "নদীর কথা")),
            writers = listOf(writer("u1", "আরিয়ান খান")),
        )
        val source = Recorder { SearchResult.Found(found) }
        var state: SearchState? = null
        launch { state = searchAfterPause(source, "নদী") }
        advanceTimeBy(SEARCH_DEBOUNCE_MILLIS + 1)
        runCurrent()

        assertEquals(listOf("আরিয়ান খান"), state?.writers?.map { it.name })
    }
}
