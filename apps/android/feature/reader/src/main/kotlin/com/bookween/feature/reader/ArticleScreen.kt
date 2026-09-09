package com.bookween.feature.reader

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.ArticleText
import com.bookween.core.model.Inline
import com.bookween.tokens.BookweenPalette

/**
 * An article, top bar and all.
 *
 * The founder's rule (README): identity comes from the web, mechanics from the
 * platform. So the title is the web's 28px serif at 1.25 with -0.015em, the
 * writer row keeps its 40dp avatar and its bottom rule, and the meta line reads
 * views · date · N min read in the order the site puts them — while the top
 * bar, its insets and its touch targets are Material 3's.
 *
 * The whole thing is one scrolling column, which is why the body is
 * [ArticleBlocks] rather than [ArticleReader]: a title that stays put while the
 * article scrolls under it is a web layout, not an app one.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ArticleScreen(
    article: Article,
    modifier: Modifier = Modifier,
    /** The thread under the article. Null while it has not been asked for. */
    comments: CommentState? = null,
    signedIn: Boolean = false,
    busy: Boolean = false,
    onBack: () -> Unit = {},
    onShare: () -> Unit = {},
    onLike: () -> Unit = {},
    onBookmark: () -> Unit = {},
    onFollow: () -> Unit = {},
    onProfile: (String) -> Unit = {},
    onSignIn: () -> Unit = {},
    comment: CommentActions = CommentActions(),
) {
    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = BookweenPalette.canvas,
        topBar = {
            TopAppBar(
                title = {},
                navigationIcon = {
                    // 48dp, stated rather than inherited.
                    //
                    // I had written that Material 3's IconButton is already
                    // 48dp. It is not: in this BOM it measures 40x40, which is
                    // under Android's own minimum, and the test caught it. The
                    // icon stays the size the site draws it; the TARGET is
                    // Android's. This is the divergence list's first row in
                    // code.
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.size(48.dp).testTag(ReaderTags.BACK),
                        colors = IconButtonDefaults.iconButtonColors(contentColor = BookweenPalette.text),
                    ) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    IconButton(
                        onClick = onShare,
                        modifier = Modifier.size(48.dp).testTag(ReaderTags.SHARE),
                        colors = IconButtonDefaults.iconButtonColors(contentColor = BookweenPalette.text),
                    ) {
                        Icon(Icons.Filled.Share, contentDescription = "Share")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = BookweenPalette.canvas,
                    scrolledContainerColor = BookweenPalette.canvas,
                ),
            )
        },
    ) { insets ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(BookweenPalette.canvas)
                .verticalScroll(rememberScrollState())
                .padding(insets)
                .padding(horizontal = 16.dp)
                // article pb-6: the gap under the last thing on the page.
                .padding(bottom = 24.dp),
        ) {
            Title(article.title)
            WriterRow(article, signedIn = signedIn, onFollow = onFollow, onProfile = onProfile)
            Cover(article)
            Spacer(Modifier.height(24.dp)) // body mt-6
            ArticleBlocks(article.content)

            EngagementBar(
                likeCount = article.likeCount,
                commentCount = comments?.page?.totalCount ?: article.commentCount,
                liked = article.reaction == "like",
                bookmarked = article.isBookmarked,
                busy = busy,
                onLike = onLike,
                onComments = comment.onFocusThread,
                onBookmark = onBookmark,
                onShare = onShare,
            )

            if (comments != null) {
                CommentThread(
                    comments = comments.page.comments,
                    totalCount = comments.page.totalCount,
                    hasMore = comments.page.comments.size < comments.page.threadCount,
                    loadingMore = comments.loadingMore,
                    signedIn = signedIn,
                    draft = comments.draft,
                    replyingTo = comments.replyingTo,
                    posting = comments.posting,
                    error = comments.error,
                    onDraft = comment.onDraft,
                    onPost = comment.onPost,
                    onReply = comment.onReply,
                    onLike = comment.onLike,
                    onDelete = comment.onDelete,
                    onLoadMore = comment.onLoadMore,
                    onProfile = onProfile,
                    onSignIn = onSignIn,
                )
            }
        }
    }
}

@Composable
private fun Title(title: String) {
    // font-serif text-[28px] font-bold leading-[1.25] tracking-[-0.015em]
    BasicText(
        text = ArticleText.build(listOf(Inline(title)), baseWeight = FontWeight.W700),
        style = TextStyle(
            fontFamily = FontFamily.Default,
            fontSize = 28.sp,
            lineHeight = 35.sp, // 28 x 1.25
            fontWeight = FontWeight.W700,
            letterSpacing = (-0.015).em,
            color = BookweenPalette.text,
            lineHeightStyle = LineHeightStyle(
                alignment = LineHeightStyle.Alignment.Center,
                trim = LineHeightStyle.Trim.None,
            ),
        ),
        modifier = Modifier.testTag(ReaderTags.TITLE),
    )
}

/** Everything the thread needs to draw itself, held by the route. */
data class CommentState(
    val page: com.bookween.core.model.CommentPageDto,
    val draft: String = "",
    val replyingTo: com.bookween.core.model.CommentDto? = null,
    val posting: Boolean = false,
    val loadingMore: Boolean = false,
    val error: String? = null,
)

/** What the thread can ask for. One object rather than eight parameters. */
data class CommentActions(
    val onFocusThread: () -> Unit = {},
    val onDraft: (String) -> Unit = {},
    val onPost: () -> Unit = {},
    val onReply: (com.bookween.core.model.CommentDto?) -> Unit = {},
    val onLike: (com.bookween.core.model.CommentDto) -> Unit = {},
    val onDelete: (com.bookween.core.model.CommentDto) -> Unit = {},
    val onLoadMore: () -> Unit = {},
)

@Composable
private fun WriterRow(
    article: Article,
    signedIn: Boolean,
    onFollow: () -> Unit,
    onProfile: (String) -> Unit,
) {
    // mt-6, avatar size-10, gap-3, border-b border-border pb-6
    Column(modifier = Modifier.padding(top = 24.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            val openProfile = article.authorCode?.let { code ->
                Modifier.clickable { onProfile(code) }
            } ?: Modifier
            Box(modifier = openProfile) { Avatar(article.authorName, article.authorImage) }
            Column(modifier = Modifier.padding(start = 12.dp).weight(1f).then(openProfile)) {
                BasicText(
                    text = ArticleText.build(
                        listOf(Inline(article.authorName)),
                        pairing = com.bookween.core.design.BookweenFonts.Interface,
                        baseWeight = FontWeight.W600,
                    ),
                    // The byline is INTERFACE, not reading: text-sm font-semibold,
                    // and therefore Inter with Noto Sans Bengali beside it.
                    style = TextStyle(
                        fontSize = 14.sp,
                        lineHeight = 20.sp,
                        fontWeight = FontWeight.W600,
                        color = BookweenPalette.text,
                    ),
                )
                val meta = listOfNotNull(
                    article.viewCount?.let { formatCount(it) },
                    article.publishedAt,
                    article.readMinutes?.let { "$it min read" },
                ).joinToString(" · ")
                if (meta.isNotEmpty()) {
                    BasicText(
                        text = ArticleText.build(
                            listOf(Inline(meta)),
                            pairing = com.bookween.core.design.BookweenFonts.Interface,
                        ),
                        style = TextStyle(
                            fontSize = 12.sp,
                            lineHeight = 16.sp,
                            color = BookweenPalette.textMuted,
                        ),
                        modifier = Modifier.padding(top = 2.dp),
                    )
                }
            }
            // Never on your own byline. And shown, not hidden, for a
            // signed-out reader — the site's own convention: they see what
            // the product does and are taken to sign in.
            if (!article.isAuthor && article.authorId.isNotEmpty()) {
                FollowButton(
                    following = article.isFollowingAuthor,
                    onClick = onFollow,
                )
            }
        }
        // border-b border-border pb-6
        Spacer(Modifier.height(24.dp))
        Spacer(
            Modifier
                .fillMaxWidth()
                .height(1.dp)
                .background(BookweenPalette.border),
        )
    }
}

@Composable
private fun FollowButton(following: Boolean, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .height(32.dp)
            .clip(CircleShape)
            .background(if (following) Color.Transparent else BookweenPalette.accent)
            .then(
                if (following) Modifier.border(1.dp, BookweenPalette.border, CircleShape)
                else Modifier,
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp)
            .testTag(ReaderTags.FOLLOW),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        BasicText(
            text = ArticleText.build(
                listOf(Inline(if (following) "Following" else "Follow")),
                pairing = com.bookween.core.design.BookweenFonts.Interface,
                baseWeight = FontWeight.W600,
            ),
            style = TextStyle(
                fontSize = 13.sp,
                fontWeight = FontWeight.W600,
                color = if (following) BookweenPalette.text else BookweenPalette.accentContrast,
            ),
        )
    }
}

@Composable
private fun Avatar(name: String, image: String? = null) {
    // size-10 text-sm. A real photo when the writer has one; otherwise the
    // initials on the surface tone. The colour is still not hashed from the
    // author id — the server sends a palette slot for a COMMENTER and none
    // for an article's author, and inventing a hash here would give the app
    // its own answer to a question the server already decides elsewhere.
    if (image != null) {
        AsyncImage(
            model = image,
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.size(40.dp).clip(CircleShape),
        )
        return
    }
    Row(
        modifier = Modifier
            .size(40.dp)
            .clip(CircleShape)
            .background(BookweenPalette.surface),
        horizontalArrangement = androidx.compose.foundation.layout.Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        BasicText(
            text = ArticleText.build(
                listOf(Inline(initialsOf(name))),
                pairing = com.bookween.core.design.BookweenFonts.Interface,
                baseWeight = FontWeight.W600,
            ),
            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.W600, color = BookweenPalette.text),
        )
    }
}

@Composable
private fun Cover(article: Article) {
    val url = article.coverImageUrl ?: return
    Column {
        AsyncImage(
            model = url,
            contentDescription = article.coverImageAlt ?: article.title,
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .padding(top = 16.dp) // figure mt-4
                .fillMaxWidth()
                .aspectRatio(1.78f) // aspect-[1.78]
                .clip(RoundedCornerShape(12.dp))
                .background(BookweenPalette.surface),
        )
        val credit = article.coverImageCredit
        if (!credit.isNullOrBlank()) {
            BasicText(
                text = ArticleText.build(
                    listOf(Inline("Image: $credit")),
                    pairing = com.bookween.core.design.BookweenFonts.Interface,
                ),
                style = TextStyle(fontSize = 11.sp, lineHeight = 15.sp, color = BookweenPalette.textMuted),
                modifier = Modifier.padding(top = 6.dp), // mt-1.5
            )
        }
    }
}

/**
 * The view count, formatted the way the ARTICLE PAGE formats it.
 *
 * Copied from `article-reading.tsx`:
 *
 *     if (value >= 1000) return `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}K`
 *     return String(value)
 *
 * Every detail of that is deliberate here, because a first guess got each one
 * wrong: the K is CAPITAL; `1000` is "1.0K" and not "1K", since `toFixed(1)`
 * keeps the zero; ten thousand and above drops the decimal entirely; and there
 * is no millions branch at all, so a million views reads "1000K".
 *
 * Worth knowing: the site has three different formatCount implementations —
 * this one, the engagement bar's (which does have an M and trims the zero) and
 * search's. They disagree. This matches the one on the screen being built; the
 * others are the web's business.
 */
internal fun formatCount(value: Int): String {
    if (value < 1000) return value.toString()
    val thousands = value / 1000.0
    // toFixed rounds half away from zero, which is HALF_UP here — not Kotlin's
    // "%.1f", which is HALF_EVEN and would make 1250 read "1.2K" against the
    // web's "1.3K".
    val rounded = java.math.BigDecimal(thousands)
        .setScale(if (value >= 10_000) 0 else 1, java.math.RoundingMode.HALF_UP)
    return "${rounded.toPlainString()}K"
}

/**
 * Initials, by CODEPOINT rather than by char.
 *
 * A Bengali name is outside the BMP nowhere, but a name can begin with an emoji
 * or an astral character, and `name.first()` would take half of one and draw a
 * broken glyph.
 */
internal fun initialsOf(name: String): String {
    val words = name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    if (words.isEmpty()) return ""
    val first = words.first().firstCodePoint()
    val last = if (words.size > 1) words.last().firstCodePoint() else ""
    return (first + last).uppercase()
}

private fun String.firstCodePoint(): String {
    if (isEmpty()) return ""
    return substring(0, Character.charCount(codePointAt(0)))
}
