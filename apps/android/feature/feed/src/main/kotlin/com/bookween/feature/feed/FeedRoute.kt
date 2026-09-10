package com.bookween.feature.feed

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.runtime.toMutableStateList
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.FeedCursor
import com.bookween.core.network.FeedResult
import com.bookween.core.network.FeedSource
import com.bookween.core.design.ArticleText
import com.bookween.tokens.BookweenPalette

/**
 * The feed, fetched and paged.
 *
 * Paging stops for three separate reasons and they are not the same thing: the
 * server said `hasMore: false`, the cursor hit the server's own cap, or a page
 * came back empty. Any one of them ends it. A client that only trusted the
 * first would page forever against a server that forgot to say stop — which is
 * exactly the bug the signed-out web feed had at its offset clamp, and this is
 * the client that would have hit it.
 */
@Composable
fun FeedRoute(
    source: FeedSource,
    modifier: Modifier = Modifier,
    signedIn: Boolean = false,
    /**
     * Room under the last card for the bottom bar to sit over.
     *
     * Inside the scroll, not around it — the bar is drawn OVER the feed the
     * way the site's `fixed` one is, so the list has to run the full height of
     * the screen or a hidden bar would leave a band of empty canvas behind it.
     */
    bottomInset: Dp = 0.dp,
    onOpen: (PostPreviewDto) -> Unit = {},
) {
    val posts: SnapshotStateList<PostPreviewDto> = remember { mutableListOf<PostPreviewDto>().toMutableStateList() }
    var cursor by remember { mutableStateOf(FeedCursor()) }
    var hasMore by remember { mutableStateOf(true) }
    // TRUE from the start, because a fetch begins in the same composition.
    //
    // Starting at false meant the very first frame had an empty list, no error
    // and nothing loading — which fell through to rendering the FEED, empty,
    // whose end-of-list hook fired instantly and asked for a second page before
    // the first had returned. A reader would see a flash of empty feed and the
    // server would get two requests for page one.
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var wanted by remember { mutableStateOf(0) }

    LaunchedEffect(wanted) {
        if (!hasMore) return@LaunchedEffect
        loading = true
        error = null
        when (val result = source.page(cursor)) {
            is FeedResult.Page -> {
                val fresh = result.page.posts.filter { new -> posts.none { it.id == new.id } }
                posts += fresh
                cursor = if (signedIn) {
                    cursor.copy(excludeIds = cursor.excludeIds + result.page.posts.map { it.id })
                } else {
                    cursor.copy(offset = cursor.offset + result.page.posts.size)
                }
                // Three independent stops. An empty page is its own: a server
                // that keeps saying hasMore while returning nothing would
                // otherwise loop.
                hasMore = result.page.hasMore && !cursor.exhausted && result.page.posts.isNotEmpty()
            }
            is FeedResult.RateLimited -> error = result.retryAfterSeconds
                ?.let { "Too many requests. Try again in $it seconds." }
                ?: "Too many requests. Try again shortly."
            is FeedResult.Offline -> error = "You appear to be offline."
            is FeedResult.Failed -> error = "Bookween couldn't load the feed."
        }
        loading = false
    }

    when {
        // The feed's own shape, shimmering, rather than a spinner in the
        // middle of an empty screen — Figma 14.01, and what the site has
        // served since the skeletons landed there.
        posts.isEmpty() && loading -> FeedSkeleton(
            modifier = modifier,
            contentPadding = PaddingValues(bottom = bottomInset),
        )

        posts.isEmpty() && error != null -> Centered(modifier) {
            Message(error!!)
            TextButton(onClick = { wanted += 1 }, modifier = Modifier.testTag(FeedTags.RETRY)) {
                Message("Try again", FontWeight.W600, BookweenPalette.accentBright)
            }
        }

        else -> Scaffold(modifier = modifier.fillMaxSize(), containerColor = BookweenPalette.canvas) { insets ->
            FeedScreen(
                posts = posts,
                contentPadding = PaddingValues(
                    top = insets.calculateTopPadding(),
                    bottom = insets.calculateBottomPadding() + bottomInset,
                ),
                loadingMore = loading,
                onOpen = onOpen,
                // Only ask when there IS more; otherwise the last card
                // composing would fire a request on every recomposition.
                onReachEnd = { if (hasMore && !loading) wanted += 1 },
            )
        }
    }
}

@Composable
private fun Centered(modifier: Modifier, content: @Composable () -> Unit) {
    Scaffold(modifier = modifier.fillMaxSize(), containerColor = BookweenPalette.canvas) { insets ->
        Column(
            modifier = Modifier.fillMaxSize().padding(insets).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) { content() }
    }
}

@Composable
private fun Message(
    text: String,
    weight: FontWeight = FontWeight.W400,
    colour: androidx.compose.ui.graphics.Color = BookweenPalette.textSecondary,
) {
    BasicText(
        text = ArticleText.build(listOf(Inline(text)), pairing = BookweenFonts.Interface, baseWeight = weight),
        style = TextStyle(fontSize = 15.sp, lineHeight = 22.sp, color = colour, textAlign = TextAlign.Center),
    )
}
