package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.bookween.core.design.Bone
import com.bookween.tokens.BookweenPalette

/**
 * What the account screens draw while their lists are in flight.
 *
 * Every one of these replaced an EMPTY STATE, not a spinner, which is the
 * worse of the two: "No friends yet", "Nothing yet.", "You aren't supporting
 * any writers yet", "No series yet", "You haven't blocked anyone" — each of
 * them a statement about the account that nothing had established, shown for
 * as long as the request took. That is the standing rule about never
 * fabricating data, in the one place it is easiest to break by accident.
 *
 * Earnings was worse still: its screen seeds a verified publisher with a
 * balance of zero, so a writer with money in the ledger was told they had
 * none until the summary answered.
 *
 * Each of these is built on the real row's own measurements, so nothing moves
 * when the data lands.
 */

/** The 64dp person row: a 44dp avatar, a name, a line of detail. */
@Composable
internal fun PersonRowsSkeleton(
    count: Int = 5,
    modifier: Modifier = Modifier,
    horizontalPadding: Dp = 16.dp,
    label: String = "Loading",
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = horizontalPadding)
            .semantics { contentDescription = label },
    ) {
        repeat(count) {
            Row(
                modifier = Modifier.fillMaxWidth().heightIn(min = 64.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Bone(Modifier.size(44.dp), strong = true, shape = CircleShape)
                Column(
                    modifier = Modifier.weight(1f).padding(start = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Bone(Modifier.width(150.dp).height(14.dp), strong = true)
                    Bone(Modifier.width(96.dp).height(11.dp))
                }
            }
        }
    }
}

/** The three stat tiles and two membership cards of `My Memberships`. */
@Composable
internal fun MembershipsSkeleton(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxWidth().testTag(MembershipsTags.SKELETON),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            repeat(3) {
                Card(Modifier.weight(1f)) {
                    Bone(Modifier.width(56.dp).height(9.dp))
                    Bone(Modifier.padding(top = 10.dp).width(48.dp).height(18.dp), strong = true)
                }
            }
        }
        Bone(Modifier.padding(top = 12.dp).width(140.dp).height(10.dp))
        repeat(2) {
            Card {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Bone(Modifier.size(40.dp), strong = true, shape = CircleShape)
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Bone(Modifier.width(130.dp).height(14.dp), strong = true)
                        Bone(Modifier.width(170.dp).height(11.dp))
                    }
                    Bone(Modifier.width(56.dp).height(16.dp), strong = true)
                }
            }
        }
    }
}

/** Two shelf cards: a title, a count line, a description, two rules. */
@Composable
internal fun SeriesSkeleton(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxWidth().testTag(SeriesLibraryTags.SKELETON),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        repeat(2) {
            Card(padding = 16.dp) {
                Bone(Modifier.width(180.dp).height(16.dp), strong = true)
                Bone(Modifier.padding(top = 8.dp).width(120.dp).height(11.dp))
                Bone(Modifier.padding(top = 10.dp).fillMaxWidth().height(11.dp))
                Bone(Modifier.padding(top = 6.dp).fillMaxWidth(0.6f).height(11.dp))
                Rule(Modifier.padding(top = 12.dp))
                Row(
                    modifier = Modifier.padding(top = 12.dp).fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Bone(Modifier.width(84.dp).height(11.dp))
                    Bone(Modifier.width(70.dp).height(11.dp))
                }
            }
        }
    }
}

/** The balance card, the month's three lines, and a few ledger rows. */
@Composable
internal fun EarningsSkeleton(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxWidth().testTag(EarningsTags.SKELETON),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Card(padding = 16.dp) {
            Bone(Modifier.width(120.dp).height(9.dp))
            // The balance itself is the one number on this screen a writer
            // came for, so it is a bone rather than a zero.
            Bone(Modifier.padding(top = 10.dp).width(140.dp).height(30.dp), strong = true)
            Bone(Modifier.padding(top = 12.dp).fillMaxWidth().height(40.dp), shape = RoundedCornerShape(10.dp))
        }
        Card(padding = 16.dp) {
            Bone(Modifier.width(96.dp).height(9.dp))
            repeat(3) {
                Row(
                    modifier = Modifier.padding(top = 12.dp).fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Bone(Modifier.width(110.dp).height(11.dp))
                    Bone(Modifier.width(56.dp).height(11.dp), strong = true)
                }
            }
        }
        Bone(Modifier.width(80.dp).height(10.dp))
        repeat(3) {
            Row(
                modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Bone(Modifier.width(180.dp).height(13.dp))
                    Bone(Modifier.width(90.dp).height(10.dp))
                }
                Bone(Modifier.width(64.dp).height(14.dp), strong = true)
            }
        }
    }
}

/** The card every one of these screens draws its blocks in. */
@Composable
private fun Card(
    modifier: Modifier = Modifier,
    padding: Dp = 12.dp,
    content: @Composable () -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(BookweenPalette.card)
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
            .padding(padding),
    ) { content() }
}

@Composable
private fun Rule(modifier: Modifier = Modifier) {
    Box(modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border))
}
