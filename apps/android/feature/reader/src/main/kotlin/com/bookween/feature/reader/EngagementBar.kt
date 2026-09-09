package com.bookween.feature.reader

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.tokens.BookweenPalette

/**
 * Like, comment, save, share — one row, one set of glyphs.
 *
 * The site keeps a single responsive component here rather than a phone bar
 * and a desktop bar, and its comment says why: the two copies drifted until a
 * desktop reader could not report a comment at all. The same rule holds across
 * clients — these are the site's own icons, not Material's nearest equivalent.
 *
 * A DISLIKE is deliberately not here. The site has one, and it is never shown
 * as a public number; on a phone a second thumb beside the first is a mis-tap
 * waiting to happen on a control whose effect a reader cannot see. Liking is
 * the affordance; the feed learns from what is read either way.
 */
@Composable
internal fun EngagementBar(
    likeCount: Int,
    commentCount: Int,
    liked: Boolean,
    bookmarked: Boolean,
    modifier: Modifier = Modifier,
    busy: Boolean = false,
    onLike: () -> Unit = {},
    onComments: () -> Unit = {},
    onBookmark: () -> Unit = {},
    onShare: () -> Unit = {},
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 12.dp)
            .testTag(ReaderTags.ENGAGEMENT),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Pill(
            icon = BookweenIcons.thumbsUp,
            label = formatEngagementCount(likeCount),
            description = "Like",
            active = liked,
            enabled = !busy,
            onClick = onLike,
            tag = ReaderTags.LIKE,
        )
        Pill(
            icon = BookweenIcons.comment,
            label = formatEngagementCount(commentCount),
            description = "$commentCount comments",
            onClick = onComments,
            tag = ReaderTags.COMMENTS,
        )
        Pill(
            icon = if (bookmarked) BookweenIcons.bookmarkFilled else BookweenIcons.bookmark,
            label = if (bookmarked) "Saved" else "Save",
            description = if (bookmarked) "Remove bookmark" else "Save article",
            active = bookmarked,
            enabled = !busy,
            onClick = onBookmark,
            tag = ReaderTags.BOOKMARK,
        )
        Pill(
            icon = BookweenIcons.share,
            label = null,
            description = "Share article",
            onClick = onShare,
            tag = ReaderTags.SHARE_PILL,
        )
    }
}

@Composable
private fun Pill(
    icon: Int,
    label: String?,
    description: String,
    onClick: () -> Unit,
    tag: String,
    active: Boolean = false,
    enabled: Boolean = true,
) {
    val ink = when {
        !enabled -> BookweenPalette.textFaint
        active -> BookweenPalette.accentBright
        else -> BookweenPalette.textSecondary
    }
    Row(
        modifier = Modifier
            .height(40.dp)
            .clip(RoundedCornerShape(percent = 50))
            .background(if (active) BookweenPalette.accent.copy(alpha = 0.12f) else Color.Transparent)
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(percent = 50))
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 14.dp)
            .semantics { contentDescription = description }
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Image(
            painter = painterResource(icon),
            contentDescription = null,
            colorFilter = ColorFilter.tint(ink),
            modifier = Modifier.size(18.dp),
        )
        if (label != null) BookweenLabel(label, 13, ink, FontWeight.W600)
    }
}

/**
 * A count, the way the ENGAGEMENT BAR shortens one — which is not how the
 * article header does it.
 *
 * The site has three `formatCount`s that disagree, and this screen draws two
 * of them a few hundred pixels apart. [formatCount] in ArticleScreen is the
 * header's ("1.0K", no millions branch at all, so a million views reads
 * "1000K"); this one is `engagement-bar.tsx`'s: `Number(x.toFixed(1))`, so the
 * trailing zero is trimmed — 1000 is "1K", 1250 is "1.3K" — and there IS a
 * millions branch.
 *
 * Two functions rather than one because the two rows really do print different
 * strings on the website, and picking either would make one of them wrong.
 * Not localised, for the same reason a Bengali phone must not print a Bengali
 * "K" beside a browser showing a Latin one.
 */
internal fun formatEngagementCount(value: Int): String = when {
    value >= 1_000_000 -> trimZero(value / 1_000_000.0) + "M"
    value >= 1_000 -> trimZero(value / 1_000.0) + "K"
    else -> value.toString()
}

/** `Number(x.toFixed(1))` — one decimal, HALF_UP, and no trailing ".0". */
private fun trimZero(value: Double): String {
    val rounded = java.math.BigDecimal(value)
        .setScale(1, java.math.RoundingMode.HALF_UP)
        .stripTrailingZeros()
    return rounded.toPlainString()
}
