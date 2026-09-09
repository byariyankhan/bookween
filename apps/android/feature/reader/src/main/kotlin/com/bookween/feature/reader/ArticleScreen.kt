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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.ArticleText
import com.bookween.core.model.Inline
import androidx.compose.ui.res.painterResource
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.WriterBadge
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
    /**
     * How to draw one suggested article.
     *
     * A slot rather than a list of cards drawn here: the ONE card lives in
     * `:feature:feed`, which already depends on this module. Null draws no
     * Related Articles section at all, which is what a caller with nothing to
     * suggest — an offline read — should pass.
     */
    relatedCard: (@Composable (com.bookween.core.model.PostPreviewDto) -> Unit)? = null,
    /**
     * Where a read is reported, once it becomes one.
     *
     * Null in a test and on a cached read — there is nothing to tell a server
     * about an article opened with no connection.
     */
    readReporter: com.bookween.core.network.EngagementSource? = null,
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
                    // Android's — a mechanic, and the only kind of difference
                    // from the web this app is allowed (README).
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.size(48.dp).testTag(ReaderTags.BACK),
                        colors = IconButtonDefaults.iconButtonColors(contentColor = BookweenPalette.text),
                    ) {
                        Icon(painterResource(BookweenIcons.arrowLeft), contentDescription = "Back")
                    }
                },
                // Save AND Share, in that order — `article-actions.tsx`, which
                // the site puts in the phone's own header (frame 234:16). This
                // bar carried Share alone, so the one place a phone reader
                // looks for Save had no Save in it. The bookmark is filled and
                // accent-coloured when the article is saved, which is the only
                // thing on this bar that is ever not text-coloured.
                actions = {
                    IconButton(
                        onClick = onBookmark,
                        modifier = Modifier.size(48.dp).testTag(ReaderTags.HEADER_BOOKMARK),
                        colors = IconButtonDefaults.iconButtonColors(
                            contentColor = if (article.isBookmarked) BookweenPalette.accent else BookweenPalette.text,
                        ),
                    ) {
                        Icon(
                            painterResource(
                                if (article.isBookmarked) BookweenIcons.bookmarkFilled else BookweenIcons.bookmark,
                            ),
                            contentDescription = if (article.isBookmarked) "Remove bookmark" else "Save article",
                        )
                    }
                    IconButton(
                        onClick = onShare,
                        modifier = Modifier.size(48.dp).testTag(ReaderTags.SHARE),
                        colors = IconButtonDefaults.iconButtonColors(contentColor = BookweenPalette.text),
                    ) {
                        Icon(painterResource(BookweenIcons.share), contentDescription = "Share")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = BookweenPalette.canvas,
                    scrolledContainerColor = BookweenPalette.canvas,
                ),
            )
        },
    ) { insets ->
        val scroll = rememberScrollState()
        // Where the article BODY ends, and how much of the screen shows at
        // once. Both are pixels in this scroller's own space, and both are
        // what decides whether a read counts — the comments and the related
        // list sit below the body and are not the article.
        var bodyBottom by remember(article.id) { mutableStateOf(0) }
        var viewportHeight by remember { mutableStateOf(0) }

        ReadProgressTracker(
            articleId = article.id,
            scroll = scroll,
            bodyBottom = bodyBottom,
            viewportHeight = viewportHeight,
            engagement = readReporter,
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(BookweenPalette.canvas)
                .onSizeChanged { viewportHeight = it.height }
                .verticalScroll(scroll)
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

            // The body's own foot. Measured here rather than at the bottom of
            // the page so "completed" means the article was finished, not that
            // the reader scrolled past the comments.
            Spacer(
                Modifier.onGloballyPositioned { coordinates ->
                    bodyBottom = coordinates.positionInParent().y.toInt() + coordinates.size.height
                },
            )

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

            // Last on the page, under the comments — where the web puts it on
            // every screen below 1180px, which is every phone.
            if (relatedCard != null) {
                RelatedArticles(article.suggested, card = relatedCard)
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
            Column(modifier = Modifier.padding(start = 12.dp).weight(1f)) {
                // Name, badge, Follow — one row, in that order.
                //
                // The app had Follow as a sibling of this whole column, which
                // pushed it to the far right of the byline as a large filled
                // pill. On the site it sits immediately after the name in the
                // same flex row (`gap-2`), and the NAME is what gives way when
                // there is not enough width (`truncate`), not the button.
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(
                        modifier = Modifier.weight(1f, fill = false).then(openProfile),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        BasicText(
                            text = ArticleText.build(
                                listOf(Inline(article.authorName)),
                                pairing = com.bookween.core.design.BookweenFonts.Interface,
                                baseWeight = FontWeight.W600,
                            ),
                            // The byline is INTERFACE, not reading: text-sm
                            // font-semibold, and therefore Inter with Noto
                            // Sans Bengali beside it.
                            style = TextStyle(
                                fontSize = 14.sp,
                                lineHeight = 20.sp,
                                fontWeight = FontWeight.W600,
                                color = BookweenPalette.text,
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f, fill = false),
                        )
                        WriterBadge(article.authorBadge)
                    }
                    // Never on your own byline. And shown, not hidden, for a
                    // signed-out reader — the site's own convention: they see
                    // what the product does and are taken to sign in.
                    if (!article.isAuthor && article.authorId.isNotEmpty()) {
                        FollowButton(
                            following = article.isFollowingAuthor,
                            onClick = onFollow,
                        )
                    }
                }
                MetaLine(article)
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

/**
 * View count, date, reading time — the line under the name.
 *
 * The eye belongs to the count and nothing else, so it is drawn beside that
 * figure rather than in front of the whole sentence. Written as one Row of
 * parts instead of a joined string for exactly that reason: the string version
 * had nowhere to put an icon, which is why the app has been showing a bare
 * "33" where the site shows an eye and 33.
 */
@Composable
private fun MetaLine(article: Article) {
    val rest = listOfNotNull(
        article.publishedAt,
        article.readMinutes?.let { "$it min read" },
    ).joinToString(" · ")
    if (article.viewCount == null && rest.isEmpty()) return

    Row(
        modifier = Modifier.padding(top = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        article.viewCount?.let { count ->
            Icon(
                painter = painterResource(BookweenIcons.eye),
                contentDescription = null,
                tint = BookweenPalette.textMuted,
                modifier = Modifier.size(12.dp),
            )
            Meta(formatCount(count), start = 4.dp)
            if (rest.isNotEmpty()) Meta("·", start = 4.dp)
        }
        if (rest.isNotEmpty()) Meta(rest, start = if (article.viewCount == null) 0.dp else 4.dp)
    }
}

@Composable
private fun Meta(text: String, start: Dp) {
    BasicText(
        text = ArticleText.build(
            listOf(Inline(text)),
            pairing = com.bookween.core.design.BookweenFonts.Interface,
        ),
        style = TextStyle(fontSize = 12.sp, lineHeight = 16.sp, color = BookweenPalette.textMuted),
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = Modifier.padding(start = start),
    )
}

/**
 * The byline's Follow, in the site's `compact` variant.
 *
 * Not the feed's: `follow-button.tsx` draws three, and this row asks for the
 * small one — h-5, 11px, an ACCENT OUTLINE rather than an accent fill. The app
 * shipped the default variant here, a 32dp filled pill, which is why the
 * button was the loudest thing on the byline and the name looked like its
 * caption.
 */
@Composable
private fun FollowButton(following: Boolean, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .height(20.dp)
            .clip(CircleShape)
            .background(if (following) BookweenPalette.surface else Color.Transparent)
            .border(
                1.dp,
                if (following) BookweenPalette.textMuted.copy(alpha = 0.3f) else BookweenPalette.accent,
                CircleShape,
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp)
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
                fontSize = 11.sp,
                lineHeight = 14.sp,
                fontWeight = FontWeight.W600,
                color = if (following) BookweenPalette.text else BookweenPalette.accent,
            ),
            maxLines = 1,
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
