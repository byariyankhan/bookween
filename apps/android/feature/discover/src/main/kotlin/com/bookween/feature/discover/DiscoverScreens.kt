package com.bookween.feature.discover

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.feature.feed.FeedScreen
import com.bookween.feature.reader.ArticleText
import com.bookween.tokens.BookweenPalette

object DiscoverTags {
    const val QUERY = "discover:query"
    const val BACK = "discover:back"
    const val RESULTS = "discover:results"
    const val EMPTY = "discover:empty"
    const val TAXONOMY = "discover:taxonomy"
    const val ENTRY = "discover:entry"
    const val HUB_TITLE = "discover:hub-title"
}

/**
 * Search.
 *
 * The field is the screen: a reader who opened search wants to type, so the
 * results are whatever the current query found and nothing competes with the
 * input for the top of the display.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SearchScreen(
    query: String,
    articles: List<PostPreviewDto>,
    modifier: Modifier = Modifier,
    searched: Boolean = false,
    onQueryChange: (String) -> Unit = {},
    onBack: () -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
) {
    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = BookweenPalette.canvas,
        topBar = {
            TopAppBar(
                navigationIcon = { BackButton(onBack, DiscoverTags.BACK) },
                title = {
                    TextField(
                        value = query,
                        onValueChange = onQueryChange,
                        singleLine = true,
                        placeholder = { Label("Search Bookween", 15, BookweenPalette.textMuted) },
                        colors = TextFieldDefaults.colors(
                            focusedContainerColor = BookweenPalette.canvas,
                            unfocusedContainerColor = BookweenPalette.canvas,
                            focusedTextColor = BookweenPalette.text,
                            unfocusedTextColor = BookweenPalette.text,
                            cursorColor = BookweenPalette.accent,
                            focusedIndicatorColor = BookweenPalette.canvas,
                            unfocusedIndicatorColor = BookweenPalette.canvas,
                        ),
                        modifier = Modifier.fillMaxWidth().testTag(DiscoverTags.QUERY),
                    )
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = BookweenPalette.canvas),
            )
        },
    ) { insets ->
        when {
            articles.isNotEmpty() -> FeedScreen(
                posts = articles,
                modifier = Modifier.testTag(DiscoverTags.RESULTS),
                contentPadding = insets,
                onOpen = onOpen,
            )
            // Only after a search has actually run. Saying "nothing found"
            // before anyone typed would be answering a question no one asked.
            searched && query.isNotBlank() -> Centered(insets) {
                Label("No articles match “$query”.", 15, BookweenPalette.textSecondary, DiscoverTags.EMPTY)
            }
            else -> Centered(insets) {
                Label("Search articles and writers.", 15, BookweenPalette.textMuted)
            }
        }
    }
}

/** The categories and topics, to browse into. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TaxonomyScreen(
    categories: List<TaxonomyEntryDto>,
    topics: List<TaxonomyEntryDto>,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onOpen: (kind: String, slug: String) -> Unit = { _, _ -> },
) {
    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = BookweenPalette.canvas,
        topBar = {
            TopAppBar(
                title = { Label("Browse", 18, BookweenPalette.text, weight = FontWeight.W600) },
                navigationIcon = { BackButton(onBack, DiscoverTags.BACK) },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = BookweenPalette.canvas),
            )
        },
    ) { insets ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().testTag(DiscoverTags.TAXONOMY),
            contentPadding = insets,
        ) {
            if (categories.isNotEmpty()) {
                item { Heading("Categories") }
                items(categories, key = { "c-${it.slug}" }) { entry ->
                    Entry(entry) { onOpen("category", entry.slug) }
                }
            }
            if (topics.isNotEmpty()) {
                item { Heading("Topics") }
                items(topics, key = { "t-${it.slug}" }) { entry ->
                    Entry(entry) { onOpen("topic", entry.slug) }
                }
            }
        }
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
private fun Heading(text: String) {
    Label(text, 13, BookweenPalette.textMuted, weight = FontWeight.W600, padding = PaddingValues(16.dp, 20.dp, 16.dp, 8.dp))
}

@Composable
private fun Entry(entry: TaxonomyEntryDto, onClick: () -> Unit) {
    Label(
        entry.label, 16, BookweenPalette.text, DiscoverTags.ENTRY,
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        // 48dp of vertical room: a list row is a touch target.
        padding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
    )
}

@Composable
private fun Centered(insets: PaddingValues, content: @Composable () -> Unit) {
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
