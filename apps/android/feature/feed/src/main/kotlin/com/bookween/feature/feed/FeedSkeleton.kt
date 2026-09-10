package com.bookween.feature.feed

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.bookween.core.design.Bone
import com.bookween.tokens.BookweenPalette

/**
 * The feed, before it arrives — Figma 14.01 (341:12), as
 * `mobile-page-skeleton.tsx` corrected it.
 *
 * A spinner says "wait"; this says "an article card is coming, and it will be
 * this shape". The app showed the spinner on every one of these surfaces
 * (founder, 2026-09-10) while the site had shipped skeletons for three of
 * them.
 *
 * Built from [FeedCardMetrics] — the numbers PostCard itself lays out with,
 * imported rather than copied. The site's own skeleton copied them once and
 * drifted 30dp, so every card jumped the moment the data landed.
 */
@Composable
fun FeedCardSkeleton(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(bottom = FeedCardMetrics.CARD_GAP)
            .semantics { contentDescription = "Loading article" },
    ) {
        // The thumbnail is the card's own aspect-video, full bleed and square
        // cornered on a phone, exactly as PostCard draws it.
        Bone(
            modifier = Modifier.fillMaxWidth().aspectRatio(FeedCardMetrics.THUMB_RATIO),
            shape = androidx.compose.ui.graphics.RectangleShape,
        )
        Row(
            modifier = Modifier.padding(
                start = FeedCardMetrics.GUTTER,
                end = FeedCardMetrics.GUTTER,
                top = FeedCardMetrics.META_TOP,
            ),
        ) {
            Bone(
                modifier = Modifier.size(FeedCardMetrics.AVATAR),
                strong = true,
                shape = CircleShape,
            )
            Column(modifier = Modifier.padding(start = FeedCardMetrics.TEXT_START)) {
                // The title's two reserved lines, inside the same 44dp the
                // real title always occupies — so nothing moves when it lands.
                Column(
                    modifier = Modifier.height(FeedCardMetrics.TITLE_HEIGHT),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Bone(Modifier.padding(top = 4.dp).fillMaxWidth().height(14.dp), strong = true)
                    Bone(Modifier.fillMaxWidth(0.7f).height(14.dp), strong = true)
                }
                Row(
                    modifier = Modifier.padding(top = 2.dp).height(18.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Bone(Modifier.width(120.dp).height(12.dp))
                }
                Row(
                    modifier = Modifier.padding(top = 4.dp).height(16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    for (width in listOf(36.dp, 28.dp, 28.dp, 52.dp)) {
                        Bone(Modifier.width(width).height(10.dp))
                    }
                }
            }
        }
    }
}

/**
 * A screen of them.
 *
 * Eight, which is what the site draws: enough to fill a phone twice over, so
 * the list does not run out of skeleton mid-scroll while the first page is
 * still in flight.
 */
@Composable
fun FeedSkeleton(
    modifier: Modifier = Modifier,
    contentPadding: PaddingValues = PaddingValues(0.dp),
    count: Int = 8,
) {
    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(FeedTags.SKELETON),
        contentPadding = contentPadding,
        // Not scrollable by a reader: there is nothing under it to reach, and
        // a skeleton that scrolls invites a tap on a card that is not there.
        userScrollEnabled = false,
    ) {
        items(count) { FeedCardSkeleton() }
    }
}

/**
 * PostCard's own measurements, named once.
 *
 * The card and its skeleton have to agree to the pixel or the page jumps when
 * the data lands. One object, two readers.
 */
internal object FeedCardMetrics {
    val CARD_GAP = 20.dp
    val GUTTER = 16.dp
    val META_TOP = 12.dp
    val TEXT_START = 10.dp
    val AVATAR = 36.dp
    val TITLE_HEIGHT = 44.dp
    const val THUMB_RATIO = 16f / 9f
}
