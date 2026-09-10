package com.bookween.feature.discover

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.WriterBadge
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.model.WriterResultDto
import com.bookween.feature.feed.FeedScreen
import com.bookween.feature.feed.FeedSkeleton
import com.bookween.core.design.Bone
import com.bookween.tokens.BookweenPalette

/** Which half of the results is showing. The site's own two tabs. */
enum class SearchTab { ARTICLES, WRITERS }

/**
 * Search, as `search-results-page.tsx` draws it.
 *
 * Rewritten against that file rather than from the endpoint, which is how the
 * first version went wrong: it kept the API's shape and invented a screen
 * around it, so the box had no magnifier and no clear button, the two filter
 * pills the frame draws (890:167) were missing, the empty state was one line
 * of grey text instead of the icon-and-heading block, the writer results were
 * parsed and thrown away, and a "Browse by category" section that exists
 * nowhere on the site had been added in their place.
 *
 * The order down the page is the frame's: back, box, result count, pills,
 * then results or the empty state.
 */
@Composable
fun SearchScreen(
    query: String,
    articles: List<PostPreviewDto>,
    modifier: Modifier = Modifier,
    writers: List<WriterResultDto> = emptyList(),
    searched: Boolean = false,
    tab: SearchTab = SearchTab.ARTICLES,
    following: Set<String> = emptySet(),
    /** Room under the last result for the bottom bar, which is drawn over it. */
    bottomInset: Dp = 0.dp,
    onTab: (SearchTab) -> Unit = {},
    onQueryChange: (String) -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    onWriter: (String) -> Unit = {},
    onFollow: (WriterResultDto) -> Unit = {},
    onBack: () -> Unit = {},
) {
    val hasQuery = query.isNotBlank()
    val count = if (tab == SearchTab.ARTICLES) articles.size else writers.size

    Column(modifier = modifier.fillMaxSize().background(BookweenPalette.canvas)) {
        // -ml-3 on the web, for the reason spelled out there: the arrow's ink
        // starts inside its own box, so aligning the BOX to the search bar
        // leaves the arrow looking indented.
        Box(
            modifier = Modifier
                .padding(start = 4.dp, top = 12.dp)
                .size(36.dp)
                .clip(CircleShape)
                .clickable(onClick = onBack)
                .testTag(DiscoverTags.BACK),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                painter = painterResource(BookweenIcons.arrowLeft),
                contentDescription = "Back",
                tint = BookweenPalette.text,
                modifier = Modifier.size(20.dp),
            )
        }

        SearchBox(query, onQueryChange)

        // "N results for "q"" — only once a search has run. Before that there
        // is no number to report and printing one is a claim about nothing.
        if (hasQuery && searched) {
            Label(
                "$count ${if (count == 1) "result" else "results"} for “$query”",
                13,
                BookweenPalette.textMuted,
                padding = PaddingValues(start = 16.dp, end = 16.dp, top = 16.dp),
            )
        }

        // Both pills, always — the frame draws them whether or not anything
        // has been typed, and they are how a reader learns writers are
        // searchable at all.
        Row(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Pill("Articles", tab == SearchTab.ARTICLES, DiscoverTags.TAB_ARTICLES) { onTab(SearchTab.ARTICLES) }
            Pill("Writers", tab == SearchTab.WRITERS, DiscoverTags.TAB_WRITERS) { onTab(SearchTab.WRITERS) }
        }

        when {
            // A query typed and no answer yet: the shape of what is coming,
            // per tab. It said "Search for articles and writers" here — the
            // screen's resting copy — through every search, so the one moment
            // a reader wants to know something is happening said nothing.
            hasQuery && !searched ->
                if (tab == SearchTab.ARTICLES) FeedSkeleton(count = 4) else WriterListSkeleton()
            !hasQuery -> Empty(query = "")
            tab == SearchTab.ARTICLES && articles.isNotEmpty() -> FeedScreen(
                posts = articles,
                modifier = Modifier.testTag(DiscoverTags.RESULTS),
                contentPadding = PaddingValues(bottom = bottomInset),
                onOpen = onOpen,
            )
            tab == SearchTab.WRITERS && writers.isNotEmpty() ->
                WriterList(writers, following, bottomInset, onWriter, onFollow)
            else -> Empty(query = query)
        }
    }
}

/**
 * The box: 48dp, 12dp radius, on the card surface with a hairline that turns
 * accent on focus, a magnifier inside its left edge and a clear button on the
 * right once there is something to clear.
 */
@Composable
private fun SearchBox(query: String, onQueryChange: (String) -> Unit) {
    val interactions = remember { MutableInteractionSource() }
    val focused by interactions.collectIsFocusedAsState()

    Row(
        modifier = Modifier
            .padding(horizontal = 16.dp, vertical = 12.dp)
            .fillMaxWidth()
            .height(48.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(BookweenPalette.card)
            .border(
                1.dp,
                if (focused) BookweenPalette.accent else BookweenPalette.border,
                RoundedCornerShape(12.dp),
            )
            .padding(start = 14.dp, end = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            painter = painterResource(BookweenIcons.search),
            contentDescription = null,
            tint = BookweenPalette.textMuted,
            modifier = Modifier.size(18.dp),
        )
        Box(modifier = Modifier.weight(1f).padding(start = 10.dp)) {
            if (query.isEmpty()) {
                Label("Search articles, writers, tags...", 14, BookweenPalette.textMuted)
            }
            BasicTextField(
                value = query,
                onValueChange = onQueryChange,
                singleLine = true,
                interactionSource = interactions,
                cursorBrush = SolidColor(BookweenPalette.accent),
                textStyle = TextStyle(fontSize = 14.sp, color = BookweenPalette.text),
                modifier = Modifier.fillMaxWidth().testTag(DiscoverTags.QUERY),
            )
        }
        if (query.isNotEmpty()) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .clickable { onQueryChange("") }
                    .testTag(DiscoverTags.CLEAR),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    painter = painterResource(BookweenIcons.close),
                    contentDescription = "Clear search",
                    tint = BookweenPalette.textMuted,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}

/**
 * Two states, not one, and the distinction is the site's own: before anyone
 * types, an empty screen means "nothing asked yet" and invites a query;
 * after a search it means "nothing matched" and names what was searched for.
 * The same box saying `No results for ""` to someone who has typed nothing is
 * both wrong and a little insulting.
 */
@Composable
private fun Empty(query: String) {
    val asked = query.isNotBlank()
    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 56.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(
            painter = painterResource(BookweenIcons.search),
            contentDescription = null,
            tint = BookweenPalette.textMuted,
            modifier = Modifier.size(36.dp),
        )
        Label(
            if (asked) "No results for \"$query\"" else "Search bookween",
            16,
            BookweenPalette.text,
            DiscoverTags.EMPTY,
            FontWeight.W500,
            padding = PaddingValues(top = 16.dp),
            align = TextAlign.Center,
        )
        Label(
            if (asked) "Try different keywords or check your spelling"
            else "Find articles by title or topic, and writers by name.",
            13,
            BookweenPalette.textMuted,
            padding = PaddingValues(top = 4.dp),
            align = TextAlign.Center,
        )
    }
}

@Composable
private fun Pill(text: String, selected: Boolean, tag: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(if (selected) BookweenPalette.card else BookweenPalette.canvas)
            .then(
                if (selected) Modifier
                else Modifier.border(1.dp, BookweenPalette.border, RoundedCornerShape(999.dp)),
            )
            .clickable(onClick = onClick)
            .testTag(tag)
            .padding(horizontal = 16.dp, vertical = 8.dp),
    ) {
        Label(
            text,
            13,
            if (selected) BookweenPalette.text else BookweenPalette.textMuted,
            weight = FontWeight.W600,
        )
    }
}

/**
 * Four rows of bones, on the writer row's own measurements — what the
 * Writers tab shows while a search is in flight.
 */
@Composable
private fun WriterListSkeleton() {
    Column(modifier = Modifier.fillMaxSize().testTag(DiscoverTags.WRITERS_SKELETON)) {
        repeat(4) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Bone(Modifier.size(44.dp), strong = true, shape = CircleShape)
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Bone(Modifier.width(140.dp).height(14.dp), strong = true)
                    Bone(Modifier.width(90.dp).height(10.dp))
                }
                Bone(Modifier.width(76.dp).height(32.dp), shape = RoundedCornerShape(percent = 50))
            }
        }
    }
}

/**
 * A writer result: avatar, name and badge, their bio, then followers and
 * articles — the site's order, which puts followers first.
 *
 * The Follow button is the row's own, as it is on the web. A writer with no
 * profile code has nowhere for the name to lead (`/id/{code}` is the only
 * address a profile has), so that row is not a link — but it is still
 * followable, which is an id and not a code.
 */
@Composable
private fun WriterList(
    writers: List<WriterResultDto>,
    following: Set<String>,
    bottomInset: Dp,
    onWriter: (String) -> Unit,
    onFollow: (WriterResultDto) -> Unit,
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize().testTag(DiscoverTags.WRITERS),
        contentPadding = PaddingValues(bottom = bottomInset),
    ) {
        items(writers, key = { it.id }) { writer ->
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .then(
                            writer.code?.let { code -> Modifier.clickable { onWriter(code) } }
                                ?: Modifier,
                        ),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Avatar(writer)
                    Column {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Label(
                                writer.name,
                                16,
                                BookweenPalette.text,
                                weight = FontWeight.W600,
                                modifier = Modifier.weight(1f, fill = false),
                            )
                            WriterBadge(writer.badgeSlug, size = 14.dp)
                        }
                        if (writer.bio.isNotBlank()) {
                            Label(
                                writer.bio,
                                13,
                                BookweenPalette.body,
                                padding = PaddingValues(top = 4.dp),
                            )
                        }
                        Label(
                            "${formatWriterCount(writer.followers)} followers · ${writer.articles} articles",
                            11,
                            BookweenPalette.textMuted,
                            padding = PaddingValues(top = 4.dp),
                        )
                    }
                }
                FollowPill(following.contains(writer.id)) { onFollow(writer) }
            }
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(BookweenPalette.border),
            )
        }
    }
}

@Composable
private fun Avatar(writer: WriterResultDto) {
    if (writer.image != null) {
        AsyncImage(
            model = writer.image,
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.size(36.dp).clip(CircleShape).background(BookweenPalette.surface),
        )
    } else {
        Box(
            Modifier.size(36.dp).clip(CircleShape).background(BookweenPalette.surface),
            contentAlignment = Alignment.Center,
        ) {
            // The SERVER's initials, not ours. It knows how to initial a
            // Bengali name, and every surface that shows one is meant to
            // agree with every other.
            Label(
                writer.initials.ifBlank { writer.name.take(1).uppercase() },
                14,
                BookweenPalette.text,
                weight = FontWeight.W600,
            )
        }
    }
}

@Composable
private fun FollowPill(following: Boolean, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(if (following) BookweenPalette.accent else BookweenPalette.canvas)
            .border(1.dp, BookweenPalette.accent, RoundedCornerShape(6.dp))
            .clickable(onClick = onClick)
            .testTag(DiscoverTags.FOLLOW)
            .padding(horizontal = 12.dp, vertical = 6.dp),
    ) {
        Label(
            if (following) "Following" else "Follow",
            11,
            if (following) BookweenPalette.accentContrast else BookweenPalette.accent,
            weight = FontWeight.W500,
        )
    }
}

/** The search page's own formatter: `1.2K`, `1.2M`. */
internal fun formatWriterCount(value: Int): String = when {
    value >= 1_000_000 -> trimOne(value / 1_000_000.0) + "M"
    value >= 1_000 -> trimOne(value / 1_000.0) + "K"
    else -> value.toString()
}

private fun trimOne(value: Double): String =
    java.math.BigDecimal(value).setScale(1, java.math.RoundingMode.HALF_UP)
        .stripTrailingZeros().toPlainString()
