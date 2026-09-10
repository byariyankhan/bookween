package com.bookween.feature.people

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.WriterBadge
import com.bookween.core.design.PrimaryButton
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.FollowedWriterDto
import com.bookween.feature.feed.FeedScreen
import com.bookween.tokens.BookweenPalette

object FollowingTags {
    const val STRIP = "following:strip"
    const val WRITER = "following:writer"
    const val STRIP_EMPTY = "following:strip-empty"
    const val FEED_EMPTY = "following:feed-empty"
    const val FIND_WRITERS = "following:find-writers"
    const val UNREAD = "following:unread"
    const val ONLINE = "following:online"
}

/**
 * The writers a reader follows, and what they wrote.
 *
 * Two things, in the site's order: the strip of writers along the top, then
 * their articles newest first. The strip carries the section's only heading,
 * and without it this screen is just a second feed.
 *
 * There is no paging. The server's query takes thirty and the route never
 * asks for more, so a "load more" here would be a control with nothing behind
 * it — the ceiling is the site's, and it is honest to stop where it stops.
 */
@Composable
fun FollowingScreen(
    writers: List<FollowedWriterDto>,
    posts: List<PostPreviewDto>,
    modifier: Modifier = Modifier,
    /** Room under the last card for the bottom bar, which is drawn over it. */
    bottomInset: Dp = 0.dp,
    onWriter: (FollowedWriterDto) -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    onFindWriters: () -> Unit = {},
) {
    // One scroll, not two stacked. The strip scrolls away with the articles
    // the way the page does; pinned above them it would eat the top of a small
    // screen on the surface whose whole content is below it.
    FeedScreen(
        posts = posts,
        modifier = modifier.fillMaxSize().background(BookweenPalette.canvas),
        contentPadding = PaddingValues(bottom = bottomInset),
        onOpen = onOpen,
        header = {
            Column(modifier = Modifier.fillMaxWidth()) {
                WritersStrip(writers, onWriter)
                if (posts.isEmpty()) {
                    EmptyFeed(onFindWriters)
                } else {
                    BookweenLabel(
                        "Latest from your writers", 15, BookweenPalette.text, FontWeight.W600,
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
                    )
                }
            }
        },
    )
}

@Composable
private fun WritersStrip(writers: List<FollowedWriterDto>, onWriter: (FollowedWriterDto) -> Unit) {
    Column(modifier = Modifier.fillMaxWidth().padding(top = 12.dp)) {
        BookweenLabel(
            "Writers you follow", 15, BookweenPalette.text, FontWeight.W600,
            modifier = Modifier.padding(horizontal = 16.dp),
        )
        if (writers.isEmpty()) {
            BookweenLabel(
                "Writers you follow will appear here.", 13, BookweenPalette.textMuted,
                modifier = Modifier
                    .padding(horizontal = 16.dp, vertical = 16.dp)
                    .testTag(FollowingTags.STRIP_EMPTY),
            )
        } else {
            LazyRow(
                modifier = Modifier.fillMaxWidth().testTag(FollowingTags.STRIP),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(writers, key = { it.id }) { writer -> WriterAvatar(writer, onWriter) }
            }
        }
    }
}

@Composable
private fun WriterAvatar(writer: FollowedWriterDto, onWriter: (FollowedWriterDto) -> Unit) {
    Column(
        modifier = Modifier
            .width(72.dp)
            .clip(RoundedCornerShape(8.dp))
            .clickable { onWriter(writer) }
            .padding(vertical = 4.dp)
            .testTag("${FollowingTags.WRITER}:${writer.id}"),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(contentAlignment = Alignment.BottomEnd) {
            Box(
                modifier = Modifier
                    .size(56.dp)
                    .clip(CircleShape)
                    .background(avatarColour(writer.colour)),
                contentAlignment = Alignment.Center,
            ) {
                if (writer.image != null) {
                    AsyncImage(
                        model = writer.image,
                        contentDescription = writer.name,
                        modifier = Modifier.size(56.dp).clip(CircleShape),
                    )
                } else {
                    // The server's own initials, not ours. It knows how to
                    // initial a Bengali name and every surface must agree.
                    BookweenLabel(writer.initials, 18, BookweenPalette.accentContrast, FontWeight.W600)
                }
            }
            if (writer.isOnline) {
                Box(
                    modifier = Modifier
                        .size(14.dp)
                        .clip(CircleShape)
                        .background(BookweenPalette.canvas)
                        .padding(2.dp)
                        .clip(CircleShape)
                        .background(BookweenPalette.online)
                        .testTag("${FollowingTags.ONLINE}:${writer.id}"),
                )
            }
        }

        if (writer.unreadPosts > 0) {
            BookweenLabel(
                // The site caps the badge at "99+" rather than letting a
                // number widen the avatar it sits on.
                if (writer.unreadPosts > 99) "99+" else writer.unreadPosts.toString(),
                11, BookweenPalette.accentContrast, FontWeight.W600,
                modifier = Modifier
                    .padding(top = 4.dp)
                    .clip(RoundedCornerShape(percent = 50))
                    .background(BookweenPalette.accent)
                    .padding(horizontal = 6.dp, vertical = 1.dp)
                    .testTag("${FollowingTags.UNREAD}:${writer.id}"),
            )
        }

        Row(
            modifier = Modifier.padding(top = 4.dp).fillMaxWidth(),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            BookweenLabel(
                writer.name, 12, BookweenPalette.textSecondary,
                modifier = Modifier.weight(1f, fill = false),
                align = TextAlign.Center,
            )
            // Every name on the site carries it, this strip included.
            WriterBadge(writer.badgeSlug, size = 11.dp, modifier = Modifier.padding(start = 3.dp))
        }
    }
}

/**
 * The state a reader who follows nobody sees, which is the FIRST state for
 * every new account — so it is the one this screen must get right.
 */
@Composable
private fun EmptyFeed(onFindWriters: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(32.dp).testTag(FollowingTags.FEED_EMPTY),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        BookweenLabel("Nothing here yet", 18, BookweenPalette.text, FontWeight.W600)
        BookweenLabel(
            "Articles from writers you follow will show up here. Find writers to follow in search.",
            14, BookweenPalette.textMuted, lineHeight = 22,
            modifier = Modifier.padding(top = 8.dp).fillMaxWidth(),
            align = TextAlign.Center,
        )
        Box(modifier = Modifier.padding(top = 20.dp).width(200.dp)) {
            PrimaryButton("Find writers", onFindWriters, tag = FollowingTags.FIND_WRITERS)
        }
    }
}

/**
 * The avatar tint the server picked.
 *
 * It sends a token NAME (`avatar-3`), not a hex value, so that renaming a
 * colour changes every surface at once. The palette here is the generated
 * one, so the two cannot drift.
 */
internal fun avatarColour(name: String): Color = when (name.substringAfterLast('-')) {
    "1" -> BookweenPalette.avatar1
    "2" -> BookweenPalette.avatar2
    "3" -> BookweenPalette.avatar3
    "4" -> BookweenPalette.avatar4
    "5" -> BookweenPalette.avatar5
    "6" -> BookweenPalette.avatar6
    "7" -> BookweenPalette.avatar7
    "8" -> BookweenPalette.avatar8
    "9" -> BookweenPalette.avatar9
    "10" -> BookweenPalette.avatar10
    "11" -> BookweenPalette.avatar11
    "12" -> BookweenPalette.avatar12
    else -> BookweenPalette.surface
}
