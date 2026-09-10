package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenLabel
import com.bookween.core.model.SiteTime
import com.bookween.core.network.SeriesLibraryItemDto
import com.bookween.tokens.BookweenPalette

object SeriesLibraryTags {
    const val SCREEN = "series:screen"
    const val EMPTY = "series:empty"
    const val SKELETON = "series:skeleton"
    fun card(id: String) = "series:card:$id"
}

/**
 * My Series — the writer's own shelf, at `/series`.
 *
 * A reading order rather than a folder: the count includes drafts, because
 * this is the writer's own view and a draft in a series is still in it. The
 * public profile's Series tab is the other view of the same thing and counts
 * published articles only.
 *
 * Opening one still goes to the site: 06.15-06.18 (rename, reorder, add
 * articles, delete) are four screens this app has not ported, and a card
 * that opened a half-built one would be worse than the real page.
 */
@Composable
fun SeriesLibraryScreen(
    series: List<SeriesLibraryItemDto>,
    modifier: Modifier = Modifier,
    /** True until the shelf answers — "No series yet" is otherwise a guess. */
    loading: Boolean = false,
    onBack: () -> Unit = {},
    onOpen: (SeriesLibraryItemDto) -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(SeriesLibraryTags.SCREEN),
    ) {
        AccountHeader("Series", onBack)
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(top = 16.dp, bottom = 40.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            BookweenLabel(
                "Organize related articles into reading collections.",
                13, BookweenPalette.textMuted, lineHeight = 19,
            )

            if (loading) {
                SeriesSkeleton()
                return@Column
            }

            if (series.isEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(BookweenPalette.card)
                        .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
                        .padding(16.dp)
                        .testTag(SeriesLibraryTags.EMPTY),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    BookweenLabel("No series yet", 16, BookweenPalette.text, FontWeight.W700)
                    BookweenLabel(
                        "A series is a reading order — a collection of your own articles " +
                            "readers can follow from the first piece to the last.",
                        12, BookweenPalette.textMuted, lineHeight = 20,
                    )
                }
                return@Column
            }

            for (item in series) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(BookweenPalette.card)
                        .border(1.dp, BookweenPalette.border, RoundedCornerShape(14.dp))
                        .clickable { onOpen(item) }
                        .padding(16.dp)
                        .testTag(SeriesLibraryTags.card(item.id)),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    BookweenLabel(
                        item.title, 16, BookweenPalette.text, FontWeight.W700, lineHeight = 20,
                    )
                    BookweenLabel(
                        (if (item.articleCount == 1) "1 article" else "${item.articleCount} articles") +
                            " · " + (if (item.visibility == "public") "Public" else "Private"),
                        12, BookweenPalette.textMuted,
                    )
                    item.description?.takeIf { it.isNotBlank() }?.let { text ->
                        BookweenLabel(
                            text, 13, BookweenPalette.textSecondary, lineHeight = 20, maxLines = 3,
                        )
                    }
                    Rule()
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        BookweenLabel("Last updated", 12, BookweenPalette.textMuted)
                        BookweenLabel(
                            SiteTime.parse(item.updatedAt)?.let { SiteTime.shortDate(it) }.orEmpty(),
                            12, BookweenPalette.text, FontWeight.W500,
                            modifier = Modifier.padding(start = 8.dp),
                        )
                    }
                    Rule()
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        BookweenLabel("Open series", 12, BookweenPalette.textMuted)
                        Column(modifier = Modifier.weight(1f)) {}
                        BookweenLabel("›", 14, BookweenPalette.accent)
                    }
                }
            }
        }
    }
}

@Composable
private fun Rule() {
    Column(
        Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border),
    ) {}
}
