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
import com.bookween.core.design.WriterBadge
import com.bookween.core.model.Inline
import coil3.compose.AsyncImage
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.model.WriterResultDto
import com.bookween.feature.feed.FeedScreen
import com.bookween.feature.feed.FeedSkeleton
import com.bookween.core.design.ArticleText
import com.bookween.tokens.BookweenPalette

object DiscoverTags {
    const val QUERY = "discover:query"
    const val TAB_ARTICLES = "discover:tab-articles"
    const val TAB_WRITERS = "discover:tab-writers"
    const val WRITERS = "discover:writers"

    /** The writer rows' own stand-in while a search is in flight. */
    const val WRITERS_SKELETON = "discover:writers-skeleton"
    const val CLEAR = "discover:clear"
    const val FOLLOW = "discover:follow"
    const val TOPICS = "discover:topics"
    const val BACK = "discover:back"
    const val RESULTS = "discover:results"
    const val EMPTY = "discover:empty"
    const val HUB_TITLE = "discover:hub-title"
}

/** One hub: its label, and the articles in it. */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun HubScreen(
    label: String,
    posts: List<PostPreviewDto>,
    modifier: Modifier = Modifier,
    parentLabel: String? = null,
    /** Category only: the topics inside it, which the web page draws as chips. */
    topics: List<TaxonomyEntryDto> = emptyList(),
    /**
     * True while the hub is still being fetched.
     *
     * Without it this screen said "Nothing published here yet." during the
     * wait — a statement about the category that nothing had established, and
     * the one thing the standing rule about never fabricating data forbids.
     */
    loading: Boolean = false,
    onBack: () -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    onTopic: (String) -> Unit = {},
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
        Column(modifier = Modifier.padding(insets)) {
            // The category page's own cross-links (its `crossLinks` slot): a
            // pill per topic inside this category. This is the ONE way into a
            // topic from inside the product — the site has no browse-all
            // screen and this app must not invent one — so leaving it out
            // meant a topic could only ever be reached by a link from
            // outside the app.
            if (topics.isNotEmpty()) {
                FlowRow(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 4.dp)
                        .testTag(DiscoverTags.TOPICS),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (topic in topics) {
                        Label(
                            topic.label,
                            12,
                            BookweenPalette.textSecondary,
                            weight = FontWeight.W500,
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(BookweenPalette.surface)
                                .clickable { onTopic(topic.slug) },
                            padding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                        )
                    }
                }
            }

            when {
                loading -> FeedSkeleton()
                posts.isEmpty() ->
                    Centered { Label("Nothing published here yet.", 15, BookweenPalette.textMuted, DiscoverTags.EMPTY) }
                else -> FeedScreen(posts = posts, onOpen = onOpen)
            }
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

/** Shared with the search screen, which is why it is internal rather than private. */
@Composable
internal fun Label(
    text: String,
    size: Int,
    colour: androidx.compose.ui.graphics.Color,
    tag: String? = null,
    weight: FontWeight = FontWeight.W400,
    modifier: Modifier = Modifier,
    padding: PaddingValues = PaddingValues(0.dp),
    align: androidx.compose.ui.text.style.TextAlign? = null,
) {
    BasicText(
        // Through ArticleText, so a Bengali category name gets the Bengali face
        // here exactly as it does in an article.
        text = ArticleText.build(listOf(Inline(text)), pairing = BookweenFonts.Interface, baseWeight = weight),
        style = TextStyle(
            fontSize = size.sp,
            lineHeight = (size + 6).sp,
            fontWeight = weight,
            color = colour,
            textAlign = align ?: androidx.compose.ui.text.style.TextAlign.Unspecified,
        ),
        modifier = (if (tag != null) modifier.testTag(tag) else modifier).padding(padding),
    )
}
