package com.bookween.feature.discover

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.Inline
import com.bookween.core.model.PostPreviewDto
import com.bookween.feature.feed.FeedScreen
import com.bookween.feature.reader.ArticleText
import com.bookween.tokens.BookweenPalette

object DiscoverTags {
    const val QUERY = "discover:query"
    const val BACK = "discover:back"
    const val RESULTS = "discover:results"
    const val EMPTY = "discover:empty"
    const val HUB_TITLE = "discover:hub-title"
}

/**
 * Search: a field, then what it found.
 *
 * No bar of its own. Search is a TAB, not a screen pushed on top of one, so
 * there is nothing to go back from and the app's own header is already above
 * it — exactly the shape `/search` has on the site, where the box sits in the
 * page under the site header rather than replacing it.
 */
@Composable
fun SearchScreen(
    query: String,
    articles: List<PostPreviewDto>,
    modifier: Modifier = Modifier,
    searched: Boolean = false,
    onQueryChange: (String) -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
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

        when {
            articles.isNotEmpty() -> FeedScreen(
                posts = articles,
                modifier = Modifier.testTag(DiscoverTags.RESULTS),
                onOpen = onOpen,
            )
            // Only after a search has actually run. Saying "nothing found"
            // before anyone typed would be answering a question no one asked.
            searched && query.isNotBlank() -> Centered {
                Label("No articles match “$query”.", 15, BookweenPalette.textSecondary, DiscoverTags.EMPTY)
            }
            else -> Centered {
                Label("Find articles by title or topic, and writers by name.", 15, BookweenPalette.textMuted)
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
