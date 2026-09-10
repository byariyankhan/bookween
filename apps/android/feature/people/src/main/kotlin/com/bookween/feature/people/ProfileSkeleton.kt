package com.bookween.feature.people

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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
 * A profile, before it arrives — Figma 14.03 (341:105).
 *
 * `/id/{code}` serves a reader and a writer and cannot know which is coming,
 * so everything down to the bio — identical in both — is drawn to the real
 * measurements, and below it this follows the READER: every account is a
 * reader until staff approve it as a writer, so that is what a visitor most
 * often waits for. The site's own skeleton makes the same choice for the same
 * reason.
 *
 * What this replaced was not a spinner but NOTHING: the route rendered an
 * empty canvas until the profile answered.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProfileSkeleton(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(ProfileTags.SKELETON)
            .semantics { contentDescription = "Loading profile" },
    ) {
        // Back, the title, Share — the row the page draws above both layouts.
        Column(modifier = Modifier.statusBarsPadding()) {
            Row(
                modifier = Modifier.fillMaxWidth().height(48.dp).padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Bone(Modifier.size(20.dp))
                Bone(
                    Modifier.padding(start = 16.dp).width(110.dp).height(16.dp),
                    strong = true,
                )
                Box(Modifier.weight(1f))
                Bone(Modifier.size(20.dp))
            }
            Box(Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border))
        }

        Column(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            // The 80dp avatar on its own line, then the name, then the
            // place/activity row, then two lines of bio — each bone inside the
            // line box its text will occupy.
            Bone(Modifier.size(80.dp), strong = true, shape = CircleShape)
            Box(
                modifier = Modifier.height(28.dp).fillMaxWidth(),
                contentAlignment = Alignment.CenterStart,
            ) { Bone(Modifier.width(190.dp).height(20.dp), strong = true) }
            Row(
                modifier = Modifier.height(20.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Bone(Modifier.width(130.dp).height(12.dp))
                Box(Modifier.width(1.dp).height(12.dp).background(BookweenPalette.border))
                Bone(Modifier.width(86.dp).height(12.dp))
            }
            Column {
                for (fraction in listOf(1f, 0.62f)) {
                    Box(
                        modifier = Modifier.height(21.dp).fillMaxWidth(),
                        contentAlignment = Alignment.CenterStart,
                    ) { Bone(Modifier.fillMaxWidth(fraction).height(12.dp)) }
                }
            }

            // Interests, as chips.
            Bone(Modifier.padding(top = 6.dp).width(72.dp).height(10.dp))
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                for (width in listOf(86.dp, 64.dp, 104.dp, 72.dp)) {
                    Bone(Modifier.width(width).height(30.dp), shape = RoundedCornerShape(12.dp))
                }
            }

            // Reading activity: the card, its two period columns, its footer.
            Bone(Modifier.padding(top = 6.dp).width(110.dp).height(10.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(BookweenPalette.card, RoundedCornerShape(12.dp))
                    .padding(16.dp),
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    PeriodColumn(Modifier.weight(1f))
                    Box(Modifier.width(1.dp).height(96.dp).background(BookweenPalette.border))
                    PeriodColumn(Modifier.weight(1f))
                }
                Box(
                    Modifier.padding(top = 16.dp).fillMaxWidth().height(1.dp)
                        .background(BookweenPalette.border),
                )
                Row(
                    modifier = Modifier.padding(top = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Box(Modifier.size(6.dp).background(BookweenPalette.border, CircleShape))
                    Bone(Modifier.width(140.dp).height(10.dp))
                }
            }
        }
    }
}

@Composable
private fun PeriodColumn(modifier: Modifier) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Bone(Modifier.width(84.dp).height(23.dp), shape = RoundedCornerShape(percent = 50))
        for (index in 0 until 2) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Bone(Modifier.size(30.dp), shape = RoundedCornerShape(8.dp))
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Bone(Modifier.width(58.dp).height(14.dp), strong = true)
                    Bone(Modifier.width(76.dp).height(10.dp))
                }
            }
        }
    }
}
