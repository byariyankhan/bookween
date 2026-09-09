package com.bookween.feature.discover

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import coil3.compose.AsyncImage
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.model.WriterResultDto
import com.bookween.feature.feed.FeedScreen
import com.bookween.core.design.ArticleText
import com.bookween.tokens.BookweenPalette

object DiscoverTags {
    const val QUERY = "discover:query"
    const val TAB_ARTICLES = "discover:tab-articles"
    const val TAB_WRITERS = "discover:tab-writers"
    const val WRITERS = "discover:writers"
    const val BROWSE = "discover:browse"
    const val BACK = "discover:back"
    const val RESULTS = "discover:results"
    const val EMPTY = "discover:empty"
    const val HUB_TITLE = "discover:hub-title"
}

/** Which half of a result set is showing. The site's own two tabs. */
enum class SearchTab { ARTICLES, WRITERS }

/**
 * Search: a field, then what it found.
 *
 * No bar of its own. Search is a TAB, not a screen pushed on top of one, so
 * there is nothing to go back from and the app's own header is already above
 * it — exactly the shape `/search` has on the site, where the box sits in the
 * page under the site header rather than replacing it.
 *
 * Two things this screen used to promise and not do. Its own placeholder says
 * "articles, writers, tags" and its empty state says "and writers by name",
 * while `results.writers` was parsed, carried the whole way here and dropped —
 * so a reader searching for a writer got an empty screen and no reason for it.
 * And the taxonomy had no entry point anywhere in the app: a category or a
 * topic could be reached only by a link from outside, never by browsing. Both
 * are here now, and neither is a new endpoint — the payloads already carried
 * them.
 */
@Composable
fun SearchScreen(
    query: String,
    articles: List<PostPreviewDto>,
    modifier: Modifier = Modifier,
    writers: List<WriterResultDto> = emptyList(),
    categories: List<TaxonomyEntryDto> = emptyList(),
    topics: List<TaxonomyEntryDto> = emptyList(),
    searched: Boolean = false,
    tab: SearchTab = SearchTab.ARTICLES,
    onTab: (SearchTab) -> Unit = {},
    onQueryChange: (String) -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    onWriter: (String) -> Unit = {},
    onHub: (String, String) -> Unit = { _, _ -> },
) {
    Column(modifier = modifier.fillMaxSize().background(BookweenPalette.canvas)) {
        TextField(
            value = query,
            onValueChange = onQueryChange,
            singleLine = true,
            placeholder = { Label("Search articles, writers, tags...", 15, BookweenPalette.textMuted) },
            colors = TextFieldDefaults.colors(
                focusedContainerColor = BookweenPalette.input,
                unfocusedContainerColor = BookweenPalette.input,
                focusedTextColor = BookweenPalette.text,
                unfocusedTextColor = BookweenPalette.text,
                cursorColor = BookweenPalette.accent,
                focusedIndicatorColor = BookweenPalette.input,
                unfocusedIndicatorColor = BookweenPalette.input,
            ),
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp)
                .testTag(DiscoverTags.QUERY),
        )

        // Only after a search has actually run. Before that there is nothing
        // to divide in two, and tabs over an empty screen are furniture.
        val ran = searched && query.isNotBlank()
        if (ran) {
            Tabs(tab, articles.size, writers.size, onTab)
        }

        when {
            !ran -> Browse(categories, topics, onHub)
            tab == SearchTab.WRITERS -> if (writers.isEmpty()) {
                Centered {
                    Label("No writers match “$query”.", 15, BookweenPalette.textSecondary, DiscoverTags.EMPTY)
                }
            } else {
                WriterList(writers, onWriter)
            }
            articles.isNotEmpty() -> FeedScreen(
                posts = articles,
                modifier = Modifier.testTag(DiscoverTags.RESULTS),
                onOpen = onOpen,
            )
            else -> Centered {
                Label("No articles match “$query”.", 15, BookweenPalette.textSecondary, DiscoverTags.EMPTY)
            }
        }
    }
}

/**
 * Articles / Writers, each carrying its own count.
 *
 * The count is what makes the other tab worth tapping: "Writers 3" is a reason
 * to look, where a bare label over an empty article list reads as another dead
 * end.
 */
@Composable
private fun Tabs(tab: SearchTab, articles: Int, writers: Int, onTab: (SearchTab) -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Tab("Articles $articles", tab == SearchTab.ARTICLES, DiscoverTags.TAB_ARTICLES) {
            onTab(SearchTab.ARTICLES)
        }
        Tab("Writers $writers", tab == SearchTab.WRITERS, DiscoverTags.TAB_WRITERS) {
            onTab(SearchTab.WRITERS)
        }
    }
}

@Composable
private fun Tab(text: String, selected: Boolean, tag: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(if (selected) BookweenPalette.accent else BookweenPalette.surface)
            .clickable(onClick = onClick)
            .testTag(tag)
            .padding(horizontal = 16.dp, vertical = 10.dp),
    ) {
        Label(
            text,
            14,
            if (selected) BookweenPalette.accentContrast else BookweenPalette.textSecondary,
            weight = FontWeight.W600,
        )
    }
}

/** A writer a search turned up, and what they have written. */
@Composable
private fun WriterList(writers: List<WriterResultDto>, onWriter: (String) -> Unit) {
    LazyColumn(
        modifier = Modifier.fillMaxSize().testTag(DiscoverTags.WRITERS),
        contentPadding = PaddingValues(vertical = 8.dp),
    ) {
        items(writers, key = { it.id }) { writer ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    // A writer with no code has no profile page to open —
                    // /id/{code} is the only address a profile has — so the
                    // row simply is not a button rather than being one that
                    // goes nowhere.
                    .let { if (writer.code != null) it.clickable { onWriter(writer.code!!) } else it }
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (writer.image != null) {
                    AsyncImage(
                        model = writer.image,
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.size(40.dp).clip(CircleShape).background(BookweenPalette.surface),
                    )
                } else {
                    Box(
                        Modifier.size(40.dp).clip(CircleShape).background(BookweenPalette.surface),
                        contentAlignment = Alignment.Center,
                    ) { Label(writer.name.take(1).uppercase(), 16, BookweenPalette.text, weight = FontWeight.W600) }
                }
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Label(writer.name, 15, BookweenPalette.text, weight = FontWeight.W600)
                    // Both counts, plainly. They are the two numbers the site
                    // shows for a writer and the only two this payload has.
                    Label(
                        "${writer.articles} ${plural(writer.articles, "article")} · " +
                            "${writer.followers} ${plural(writer.followers, "follower")}",
                        13,
                        BookweenPalette.textMuted,
                    )
                }
            }
        }
    }
}

private fun plural(count: Int, word: String) = if (count == 1) word else word + "s"

/**
 * What the screen offers before anyone has typed: the site's own categories
 * and topics, each one a tap from the hub it names.
 *
 * The taxonomy can be absent — offline, or a failed call — and then this falls
 * back to the sentence that was here before. An empty "Browse" heading over
 * nothing would be worse than no heading at all.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Browse(
    categories: List<TaxonomyEntryDto>,
    topics: List<TaxonomyEntryDto>,
    onHub: (String, String) -> Unit,
) {
    if (categories.isEmpty() && topics.isEmpty()) {
        Centered { Label("Find articles by title or topic, and writers by name.", 15, BookweenPalette.textMuted) }
        return
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize().testTag(DiscoverTags.BROWSE),
        contentPadding = PaddingValues(bottom = 24.dp),
    ) {
        if (categories.isNotEmpty()) {
            item { Heading("Browse by category") }
            items(categories, key = { "category:" + it.slug }) { entry ->
                HubRow(entry.label) { onHub("category", entry.slug) }
            }
        }
        if (topics.isNotEmpty()) {
            item { Heading("Topics") }
            item {
                FlowRow(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (topic in topics) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(BookweenPalette.surface)
                                .clickable { onHub("topic", topic.slug) }
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                        ) { Label(topic.label, 13, BookweenPalette.textSecondary) }
                    }
                }
            }
        }
    }
}

@Composable
private fun Heading(text: String) {
    Label(
        text,
        13,
        BookweenPalette.textMuted,
        weight = FontWeight.W600,
        modifier = Modifier.fillMaxWidth(),
        padding = PaddingValues(start = 16.dp, end = 16.dp, top = 20.dp, bottom = 8.dp),
    )
}

@Composable
private fun HubRow(label: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Label(label, 15, BookweenPalette.text)
    }
}

/** One hub: its label, and the articles in it. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HubScreen(
    label: String,
    posts: List<PostPreviewDto>,
    modifier: Modifier = Modifier,
    parentLabel: String? = null,
    onBack: () -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
) {
    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = BookweenPalette.canvas,
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Label(label, 18, BookweenPalette.text, DiscoverTags.HUB_TITLE, FontWeight.W600)
                        // A topic says which category it belongs to, the way the
                        // web page does — otherwise "Sport" alone is unmoored.
                        if (parentLabel != null) Label(parentLabel, 12, BookweenPalette.textMuted)
                    }
                },
                navigationIcon = { BackButton(onBack, DiscoverTags.BACK) },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = BookweenPalette.canvas),
            )
        },
    ) { insets ->
        if (posts.isEmpty()) {
            Centered(insets) { Label("Nothing published here yet.", 15, BookweenPalette.textMuted, DiscoverTags.EMPTY) }
        } else {
            FeedScreen(posts = posts, contentPadding = insets, onOpen = onOpen)
        }
    }
}

@Composable
private fun BackButton(onBack: () -> Unit, tag: String) {
    // 48dp, the platform minimum — Material 3's own IconButton is 40.
    IconButton(
        onClick = onBack,
        modifier = Modifier.size(48.dp).testTag(tag),
        colors = IconButtonDefaults.iconButtonColors(contentColor = BookweenPalette.text),
    ) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
}

@Composable
private fun Centered(insets: PaddingValues = PaddingValues(0.dp), content: @Composable () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().padding(insets).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) { content() }
}

@Composable
private fun Label(
    text: String,
    size: Int,
    colour: androidx.compose.ui.graphics.Color,
    tag: String? = null,
    weight: FontWeight = FontWeight.W400,
    modifier: Modifier = Modifier,
    padding: PaddingValues = PaddingValues(0.dp),
) {
    BasicText(
        // Through ArticleText, so a Bengali category name gets the Bengali face
        // here exactly as it does in an article.
        text = ArticleText.build(listOf(Inline(text)), pairing = BookweenFonts.Interface, baseWeight = weight),
        style = TextStyle(fontSize = size.sp, lineHeight = (size + 6).sp, fontWeight = weight, color = colour),
        modifier = (if (tag != null) modifier.testTag(tag) else modifier).padding(padding),
    )
}
