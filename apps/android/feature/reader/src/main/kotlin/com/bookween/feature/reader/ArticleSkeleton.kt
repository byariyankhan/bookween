package com.bookween.feature.reader

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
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
 * The article, before it arrives — Figma 14.02 (341:69).
 *
 * Every bone sits in the box its real element occupies, which is the whole
 * point of a skeleton and the part that is easy to get wrong: the title is
 * three lines at the reader's own 35dp rhythm, the body's lines are on its
 * 28dp one, and the cover is the same `aspect-[1.78]`. A skeleton on a
 * tighter rhythm than the page it stands in for makes the text jump the
 * moment it lands, which is worse than the spinner it replaced.
 */
@Composable
fun ArticleSkeleton(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(ReaderTags.SKELETON)
            .semantics { contentDescription = "Loading article" },
    ) {
        // The real bar: a 48dp back target with a 20dp glyph, and two more of
        // the same on the right (Save, Share).
        Row(
            modifier = Modifier.statusBarsPadding().fillMaxWidth().height(56.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Glyph()
            Box(Modifier.weight(1f))
            Glyph()
            Glyph()
        }

        Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
            // Title: 28/35, three lines, the last one short.
            for (fraction in listOf(1f, 1f, 0.55f)) {
                Box(
                    modifier = Modifier.fillMaxWidth().height(35.dp),
                    contentAlignment = Alignment.CenterStart,
                ) { Bone(Modifier.fillMaxWidth(fraction).height(20.dp), strong = true) }
            }

            // The byline: a 40dp avatar, a name and a line of meta under it.
            Row(
                modifier = Modifier.padding(top = 24.dp).fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Bone(Modifier.size(40.dp), strong = true, shape = CircleShape)
                Column(
                    modifier = Modifier.padding(start = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Bone(Modifier.width(120.dp).height(14.dp), strong = true)
                    Bone(Modifier.width(80.dp).height(10.dp))
                }
            }
            Box(
                Modifier.padding(top = 24.dp).fillMaxWidth().height(1.dp)
                    .background(BookweenPalette.border),
            )

            // The cover, at the reader's own ratio.
            Bone(
                modifier = Modifier.padding(top = 24.dp).fillMaxWidth().aspectRatio(1.78f),
                shape = RoundedCornerShape(12.dp),
            )

            // Two paragraphs, on the body's 28dp line.
            for (paragraph in listOf(listOf(1f, 1f, 1f, 1f, 0.72f), listOf(1f, 1f, 0.54f))) {
                Box(Modifier.height(20.dp))
                for (fraction in paragraph) {
                    Box(
                        modifier = Modifier.fillMaxWidth().height(28.dp),
                        contentAlignment = Alignment.CenterStart,
                    ) { Bone(Modifier.fillMaxWidth(fraction).height(12.dp)) }
                }
            }
        }
    }
}

@Composable
private fun Glyph() {
    Box(Modifier.size(48.dp), contentAlignment = Alignment.Center) {
        Bone(Modifier.size(20.dp))
    }
}
