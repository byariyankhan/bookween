package com.bookween.feature.feed

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.design.ArticleText
import com.bookween.tokens.BookweenPalette

object FeedTags {
    const val LIST = "feed:list"
    const val CARD = "feed:card"
    const val LOADING_MORE = "feed:loading-more"
    const val RETRY = "feed:retry"
}

/**
 * The home feed.
 *
 * A LazyColumn, not a scrolling Column: a feed is unbounded, and composing
 * every card a reader has ever paged past is how a phone runs out of memory.
 * That is the platform half of the founder's rule; the card itself is the web's
 * — 16/22 semibold title over two reserved lines, a 36dp avatar, the stats row
 * in the site's own order.
 *
 * The title reserving two lines whatever its length is deliberate and is the
 * web's decision: a grid whose cards change height as titles wrap reflows while
 * a reader is looking at it.
 */
@Composable
fun FeedScreen(
    posts: List<PostPreviewDto>,
    modifier: Modifier = Modifier,
    contentPadding: PaddingValues = PaddingValues(0.dp),
    loadingMore: Boolean = false,
    onOpen: (PostPreviewDto) -> Unit = {},
    onReachEnd: () -> Unit = {},
    /**
     * Anything that scrolls WITH the cards rather than above them.
     *
     * A profile's header and a Following strip both belong to the same scroll
     * as the list under them — the site scrolls them away together. Stacking
     * them in a Column outside instead pins them, and on a small screen a long
     * bio then pushes the whole feed off the display with no way to reach it.
     */
    header: (@Composable () -> Unit)? = null,
) {
    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(FeedTags.LIST),
        contentPadding = contentPadding,
    ) {
        header?.let { item(key = "header") { it() } }
        items(posts, key = { it.id }) { post ->
            PostCard(post, onOpen = { onOpen(post) })
        }
        if (loadingMore) {
            item {
                Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(
                        color = BookweenPalette.accentBright,
                        modifier = Modifier.testTag(FeedTags.LOADING_MORE),
                    )
                }
            }
        }
        // Asking for the next page when the last card composes, rather than on
        // a scroll offset: it fires once per page and needs no scroll listener.
        item { LaunchedOnce(onReachEnd) }
    }
}

@Composable
private fun LaunchedOnce(action: () -> Unit) {
    androidx.compose.runtime.LaunchedEffect(Unit) { action() }
}

@Composable
private fun PostCard(post: PostPreviewDto, onOpen: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onOpen)
            .testTag(FeedTags.CARD)
            .padding(bottom = 20.dp),
    ) {
        Thumbnail(post)
        // px-4 pt-3 — the text keeps its own gutter on a phone because the row
        // around it does not have one.
        Row(modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 12.dp)) {
            Avatar(post)
            Column(modifier = Modifier.padding(start = 10.dp)) {
                BasicText(
                    text = ArticleText.build(
                        listOf(Inline(post.title)),
                        pairing = BookweenFonts.Interface,
                        baseWeight = FontWeight.W600,
                    ),
                    // h-11 (44dp) reserved for exactly two lines at 16/22, so a
                    // one-line title and a two-line title make the same card.
                    style = TextStyle(
                        fontSize = 16.sp,
                        lineHeight = 22.sp,
                        fontWeight = FontWeight.W600,
                        color = BookweenPalette.text,
                        fontFamily = FontFamily.Default,
                    ),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.heightIn(min = 44.dp),
                )
                Label(post.authorName, size = 13, colour = BookweenPalette.body, weight = FontWeight.W500, top = 2)
                Stats(post)
            }
        }
    }
}

@Composable
private fun Thumbnail(post: PostPreviewDto) {
    Box {
        AsyncImage(
            model = post.thumbnailUrl,
            contentDescription = null, // the title beside it already says what this is
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .fillMaxWidth()
                // aspect-video, and NO corner radius on a phone: the web's
                // `sm:rounded-card` starts at the small breakpoint, so a card
                // that spans the screen has square corners.
                .aspectRatio(16f / 9f)
                .background(BookweenPalette.surface),
        )
        // bg-black/70, bottom-right, 11px medium — the read time.
        Box(
            Modifier
                .align(Alignment.BottomEnd)
                .padding(8.dp)
                .clip(RoundedCornerShape(4.dp))
                .background(androidx.compose.ui.graphics.Color(0xB3000000))
                .padding(horizontal = 8.dp, vertical = 4.dp),
        ) {
            Label("${post.readMinutes} min", size = 11, colour = BookweenPalette.text, weight = FontWeight.W500)
        }
    }
}

@Composable
private fun Avatar(post: PostPreviewDto) {
    // size-9 (36dp) on the card, against the article header's 40.
    if (post.authorImage != null) {
        AsyncImage(
            model = post.authorImage,
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.size(36.dp).clip(CircleShape).background(BookweenPalette.surface),
        )
    } else {
        Box(
            Modifier.size(36.dp).clip(CircleShape).background(BookweenPalette.surface),
            contentAlignment = Alignment.Center,
        ) {
            Label(post.authorName.take(1).uppercase(), size = 14, colour = BookweenPalette.text, weight = FontWeight.W600)
        }
    }
}

@Composable
private fun Stats(post: PostPreviewDto) {
    Row(
        modifier = Modifier.padding(top = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Label(formatFeedCount(post.views), size = 11, colour = BookweenPalette.textMuted)
        Label(formatFeedCount(post.likes), size = 11, colour = BookweenPalette.textMuted)
        Label(formatFeedCount(post.comments), size = 11, colour = BookweenPalette.textMuted)
        Label("·", size = 11, colour = BookweenPalette.textMuted)
        Label(post.publishedShort.orEmpty(), size = 11, colour = BookweenPalette.textMuted)
    }
}

@Composable
private fun Label(
    text: String,
    size: Int,
    colour: androidx.compose.ui.graphics.Color,
    weight: FontWeight = FontWeight.W400,
    top: Int = 0,
) {
    BasicText(
        // Through ArticleText so a Bengali title, name or topic gets the
        // Bengali face here exactly as it does in an article.
        text = ArticleText.build(listOf(Inline(text)), pairing = BookweenFonts.Interface, baseWeight = weight),
        style = TextStyle(
            fontSize = size.sp,
            lineHeight = (size + 5).sp,
            fontWeight = weight,
            color = colour,
            fontFamily = FontFamily.Default,
        ),
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = if (top > 0) Modifier.padding(top = top.dp) else Modifier,
    )
}

/** The feed card's own rule (post-card.tsx): thousands as `1.2K`, millions as `1.2M`. */
internal fun formatFeedCount(value: Int): String = when {
    value >= 1_000_000 -> "${trim(value / 1_000_000.0)}M"
    value >= 1_000 -> "${trim(value / 1_000.0)}K"
    else -> value.toString()
}

// `Number((v).toFixed(1))` in JS drops a trailing ".0"; the article page's own
// formatter does NOT, and the two really do differ on the site.
private fun trim(value: Double): String {
    val one = java.math.BigDecimal(value).setScale(1, java.math.RoundingMode.HALF_UP)
    return one.stripTrailingZeros().toPlainString()
}
