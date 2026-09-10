package com.bookween.feature.discover

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.model.TaxonomyHubDto
import com.bookween.core.model.WriterResultDto
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.HubResult
import com.bookween.core.network.SearchResult
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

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
    /** Only for the writer rows' Follow button. Null leaves the taps inert. */
    people: PeopleSource? = null,
    bottomInset: Dp = 0.dp,
    onOpen: (PostPreviewDto) -> Unit = {},
    onWriter: (String) -> Unit = {},
    onBack: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var query by remember { mutableStateOf("") }
    var state by remember { mutableStateOf(SearchState()) }
    var tab by remember { mutableStateOf(SearchTab.ARTICLES) }
    // Who the reader follows, as this screen has changed it. The row's button
    // starts from the server's `isFollowing` and this only records taps, so a
    // fresh search's answer is never overwritten by a stale local guess.
    val followed = remember { mutableStateMapOf<String, Boolean>() }

    // Keyed on the query: a new keystroke cancels the coroutine still waiting
    // out the pause for the previous one.
    LaunchedEffect(query) { state = searchAfterPause(source, query) }

    SearchScreen(
        bottomInset = bottomInset,
        query = query,
        articles = state.articles,
        modifier = modifier,
        writers = state.writers,
        searched = state.searched,
        tab = tab,
        following = state.writers
            .filter { followed[it.id] ?: it.isFollowing }
            .map { it.id }
            .toSet(),
        onTab = { tab = it },
        onQueryChange = { query = it },
        onOpen = onOpen,
        onWriter = onWriter,
        onFollow = { writer ->
            val next = !(followed[writer.id] ?: writer.isFollowing)
            followed[writer.id] = next
            scope.launch {
                // The server decides. A refusal puts the button back rather
                // than leaving it claiming a relationship that does not exist.
                if (people?.setFollowing(writer.id, next) == false) followed[writer.id] = !next
            }
        },
        onBack = onBack,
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
    onTopic: (String) -> Unit = {},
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
        topics = hub?.topics.orEmpty(),
        loading = hub == null && !missing,
        onBack = onBack,
        onOpen = onOpen,
        onTopic = onTopic,
    )
}
