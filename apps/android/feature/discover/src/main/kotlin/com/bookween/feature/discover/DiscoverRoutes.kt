package com.bookween.feature.discover

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.model.TaxonomyDto
import com.bookween.core.model.TaxonomyHubDto
import com.bookween.core.model.WriterResultDto
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.HubResult
import com.bookween.core.network.SearchResult
import com.bookween.core.network.TaxonomyResult
import kotlinx.coroutines.delay

/** How long a reader stops typing before the query is sent. */
const val SEARCH_DEBOUNCE_MILLIS: Long = 300

/**
 * What the search screen shows for one query.
 *
 * [searched] is not "articles is empty": before anyone has typed, an empty list
 * means "nothing asked yet" and the screen invites a query. After a search that
 * found nothing it means "nothing matched". Same list, two different things to
 * say.
 */
data class SearchState(
    val articles: List<PostPreviewDto> = emptyList(),
    val writers: List<WriterResultDto> = emptyList(),
    val searched: Boolean = false,
)

/**
 * One query, after the reader stops typing.
 *
 * A plain suspend function rather than the body of the LaunchedEffect, because
 * the debounce is the part worth testing and testing it through a composable
 * means fighting the frame clock. Here [delay] is virtual time and cancellation
 * is a `cancel()` call, so the property that matters — a query cancelled
 * mid-pause never reaches the network — is asserted directly.
 */
internal suspend fun searchAfterPause(
    source: DiscoverySource,
    query: String,
    debounceMillis: Long = SEARCH_DEBOUNCE_MILLIS,
): SearchState {
    val trimmed = query.trim()
    if (trimmed.isEmpty()) return SearchState()
    // The pause comes BEFORE the request, and that ordering is the debounce:
    // the caller cancels this coroutine on the next keystroke, so only the
    // query a reader stopped on is ever sent. Reversed, typing "নদী" is three
    // requests whose answers can arrive out of order — the screen then shows
    // results for "ন" because they came back last.
    delay(debounceMillis)
    return when (val result = source.search(trimmed)) {
        is SearchResult.Found ->
            SearchState(result.results.articles, result.results.writers, searched = true)
        // A failed search shows no results rather than stale ones from a
        // previous query, which would be worse than an empty screen.
        else -> SearchState(searched = true)
    }
}

@Composable
fun SearchRoute(
    source: DiscoverySource,
    modifier: Modifier = Modifier,
    onOpen: (PostPreviewDto) -> Unit = {},
    onWriter: (String) -> Unit = {},
    onHub: (String, String) -> Unit = { _, _ -> },
) {
    var query by remember { mutableStateOf("") }
    var state by remember { mutableStateOf(SearchState()) }
    var tab by remember { mutableStateOf(SearchTab.ARTICLES) }
    var taxonomy by remember { mutableStateOf<TaxonomyDto?>(null) }

    // Keyed on the query: a new keystroke cancels the coroutine still waiting
    // out the pause for the previous one.
    LaunchedEffect(query) {
        state = searchAfterPause(source, query)
        // A new query means new counts. Staying on Writers while the new
        // search found only articles shows an empty screen for a search that
        // worked, so the tab resets with the results it describes.
        tab = SearchTab.ARTICLES
    }

    // Once, and not with the query: the taxonomy is the same list whatever
    // anyone types, and it is only ever shown before they type.
    LaunchedEffect(Unit) {
        (source.taxonomy() as? TaxonomyResult.Found)?.let { taxonomy = it.taxonomy }
    }

    SearchScreen(
        query = query,
        articles = state.articles,
        modifier = modifier,
        writers = state.writers,
        categories = taxonomy?.categories.orEmpty(),
        topics = taxonomy?.topics.orEmpty(),
        searched = state.searched,
        tab = tab,
        onTab = { tab = it },
        onQueryChange = { query = it },
        onOpen = onOpen,
        onWriter = onWriter,
        onHub = onHub,
    )
}

@Composable
fun HubRoute(
    kind: String,
    slug: String,
    source: DiscoverySource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
) {
    var hub by remember(kind, slug) { mutableStateOf<TaxonomyHubDto?>(null) }
    var missing by remember(kind, slug) { mutableStateOf(false) }

    LaunchedEffect(kind, slug) {
        when (val result = source.hub(kind, slug)) {
            is HubResult.Found -> hub = result.hub
            HubResult.NotFound -> missing = true
            else -> Unit
        }
    }

    HubScreen(
        // Falls back to the slug until the label arrives, so the bar is never
        // empty — and a deep link into a category shows WHERE it went
        // immediately rather than a blank header.
        label = hub?.label ?: if (missing) "Not found" else slug,
        posts = hub?.posts.orEmpty(),
        modifier = modifier,
        parentLabel = hub?.parentLabel,
        onBack = onBack,
        onOpen = onOpen,
    )
}
