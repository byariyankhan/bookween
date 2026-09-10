package com.bookween.feature.feed

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenFonts
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.WriterBadge
import com.bookween.core.model.Inline
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.design.ArticleText
import com.bookween.tokens.BookweenPalette

object FeedTags {
    const val LIST = "feed:list"
    const val CARD = "feed:card"
    const val LOADING_MORE = "feed:loading-more"

    /** The card-shaped stand-in a surface draws while its posts are in flight. */
    const val SKELETON = "feed:skeleton"
    const val RETRY = "feed:retry"

    /** The bookmarks screen's remove affordance, drawn on the card itself. */
    const val REMOVE_BOOKMARK = "feed:remove-bookmark"
    const val MANAGE = "feed:manage"
    const val MANAGE_EDIT = "feed:manage:edit"
    const val MANAGE_DELETE = "feed:manage:delete"
}

/**
 * What an author may do with their OWN article, from the card.
 *
 * `post-manage-menu.tsx` is the site's version and it draws three rows —
 * Edit, Change cover, Delete. Change cover is not here yet: it uploads under
 * the article's own storage key and then PATCHes the post, which is a second
 * flow rather than a second row. Edit and Delete are the two the founder
 * asked for on 2026-09-10, when the app had neither.
 */
data class PostOwnerActions(val onEdit: () -> Unit, val onDelete: () -> Unit)

/**
 * The home feed.
 *
 * A LazyColumn, not a scrolling Column: a feed is unbounded, and composing
 * every card a reader has ever paged past is how a phone runs out of memory.
 * That is the platform half of the founder's rule; the card itself is the web's
 * — 16/22 semibold title over two reserved lines, a 36dp avatar, the stats row
 * in the site's own order.
 *
 * The title reserving two lines whatever its length is deliberate and is the
 * web's decision: a grid whose cards change height as titles wrap reflows while
 * a reader is looking at it.
 */
@Composable
fun FeedScreen(
    posts: List<PostPreviewDto>,
    modifier: Modifier = Modifier,
    contentPadding: PaddingValues = PaddingValues(0.dp),
    loadingMore: Boolean = false,
    onOpen: (PostPreviewDto) -> Unit = {},
    onReachEnd: () -> Unit = {},
    /**
     * Anything that scrolls WITH the cards rather than above them.
     *
     * A profile's header and a Following strip both belong to the same scroll
     * as the list under them — the site scrolls them away together. Stacking
     * them in a Column outside instead pins them, and on a small screen a long
     * bio then pushes the whole feed off the display with no way to reach it.
     */
    header: (@Composable () -> Unit)? = null,
    /**
     * The author's own kebab, per card. Null everywhere it is not their work,
     * which is every surface except their own profile.
     */
    owner: ((PostPreviewDto) -> PostOwnerActions)? = null,
) {
    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(FeedTags.LIST),
        contentPadding = contentPadding,
    ) {
        header?.let { item(key = "header") { it() } }
        items(posts, key = { it.id }) { post ->
            PostCard(post, owner = owner?.invoke(post), onOpen = { onOpen(post) })
        }
        if (loadingMore) {
            // One more card's worth of bones, not a spinner: the next page is
            // more of the same shape, and saying so is what a skeleton is for.
            item {
                FeedCardSkeleton(modifier = Modifier.testTag(FeedTags.LOADING_MORE))
            }
        }
        // Asking for the next page when the last card composes, rather than on
        // a scroll offset: it fires once per page and needs no scroll listener.
        item { LaunchedOnce(onReachEnd) }
    }
}

@Composable
private fun LaunchedOnce(action: () -> Unit) {
    androidx.compose.runtime.LaunchedEffect(Unit) { action() }
}

/**
 * ONE card, everywhere a post appears.
 *
 * Public because the feed is not the only surface that shows a post: the
 * article page's Related Articles list draws the same card, and so does a
 * hub and a search result. The site's own standing rule
 * (`components/feed/post-card.tsx`): "this card is what a post looks like
 * everywhere on the site. Do not fork it per screen."
 */
@Composable
fun PostCard(
    post: PostPreviewDto,
    /**
     * The bookmarks screen's own affordance, and a PROP rather than a second
     * card: `post-card.tsx` takes `showBookmarkAction` for exactly this, and
     * the standing rule is that this card is what a post looks like
     * everywhere. Null on every other surface, which draws nothing.
     *
     * Declared BEFORE `onOpen` on purpose: a trailing lambda binds to the
     * LAST parameter, so putting this last would have silently rebound every
     * existing `PostCard(post) { open it }` to the bookmark action.
     */
    onRemoveBookmark: (() -> Unit)? = null,
    /** The author's own menu, drawn over the thumbnail's top-right corner. */
    owner: PostOwnerActions? = null,
    onOpen: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onOpen)
            .testTag(FeedTags.CARD)
            .padding(bottom = FeedCardMetrics.CARD_GAP),
    ) {
        if (owner != null) {
            Box {
                Thumbnail(post)
                OwnerMenu(post, owner)
            }
        } else if (onRemoveBookmark == null) {
            Thumbnail(post)
        } else {
            Box {
                Thumbnail(post)
                // right-3 top-3 on the site, a filled accent bookmark.
                Box(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(12.dp)
                        .size(28.dp)
                        .clickable(onClick = onRemoveBookmark)
                        .semantics { contentDescription = "Remove ${post.title} from bookmarks" }
                        .testTag(FeedTags.REMOVE_BOOKMARK),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        painter = painterResource(BookweenIcons.bookmarkFilled),
                        contentDescription = null,
                        tint = BookweenPalette.accent,
                        modifier = Modifier.size(24.dp),
                    )
                }
            }
        }
        // px-4 pt-3 — the text keeps its own gutter on a phone because the row
        // around it does not have one.
        Row(
            modifier = Modifier.padding(
                start = FeedCardMetrics.GUTTER,
                end = FeedCardMetrics.GUTTER,
                top = FeedCardMetrics.META_TOP,
            ),
        ) {
            Avatar(post)
            Column(modifier = Modifier.padding(start = FeedCardMetrics.TEXT_START)) {
                BasicText(
                    text = ArticleText.build(
                        listOf(Inline(post.title)),
                        pairing = BookweenFonts.Interface,
                        baseWeight = FontWeight.W600,
                    ),
                    // h-11 (44dp) reserved for exactly two lines at 16/22, so a
                    // one-line title and a two-line title make the same card.
                    style = TextStyle(
                        fontSize = 16.sp,
                        lineHeight = 22.sp,
                        fontWeight = FontWeight.W600,
                        color = BookweenPalette.text,
                        fontFamily = FontFamily.Default,
                    ),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.heightIn(min = FeedCardMetrics.TITLE_HEIGHT),
                )
                Row(
                    modifier = Modifier.padding(top = 2.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Label(
                        post.authorName,
                        size = 13,
                        colour = BookweenPalette.body,
                        weight = FontWeight.W500,
                        modifier = Modifier.weight(1f, fill = false),
                    )
                    // size-3.5 beside the name, exactly where post-card.tsx
                    // puts it. The card carried `authorBadgeSlug` from the
                    // first day and drew nothing with it.
                    WriterBadge(post.authorBadgeSlug, size = 14.dp)
                }
                Stats(post)
            }
        }
    }
}

/**
 * The author's kebab, over the cover's top-right corner.
 *
 * `size-7 rounded-control bg-black/60` on the site, with a vertical dots
 * glyph — over a photograph, a plain icon disappears into whatever is behind
 * it, which is why it carries its own dark chip.
 *
 * The menu is a Popup, not a Column in the card: the drafts list drew its menu
 * inline behind a full-screen tap-catcher and every row in it was unreachable
 * — the bug the founder reported the same day. A Popup is its own window,
 * above everything, and dismisses itself on an outside tap.
 */
@Composable
private fun BoxScope.OwnerMenu(post: PostPreviewDto, owner: PostOwnerActions) {
    var open by remember(post.id) { mutableStateOf(false) }
    Box(modifier = Modifier.align(Alignment.TopEnd).padding(12.dp)) {
        Box(
            modifier = Modifier
                .size(28.dp)
                .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                .background(Color.Black.copy(alpha = 0.6f))
                .clickable { open = true }
                .semantics { contentDescription = "Manage article" }
                .testTag(FeedTags.MANAGE),
            contentAlignment = Alignment.Center,
        ) {
            BookweenLabel("⋮", 16, BookweenPalette.text, FontWeight.W700)
        }
        if (open) {
            Popup(
                alignment = Alignment.TopEnd,
                onDismissRequest = { open = false },
                properties = PopupProperties(focusable = true),
            ) {
                Column(
                    modifier = Modifier
                        .widthIn(min = 160.dp)
                        .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                        .background(BookweenPalette.popup)
                        .border(
                            1.dp,
                            BookweenPalette.border,
                            RoundedCornerShape(BookweenForms.ControlRadius),
                        ),
                ) {
                    OwnerRow("Edit", BookweenPalette.text, FeedTags.MANAGE_EDIT) {
                        open = false
                        owner.onEdit()
                    }
                    OwnerRow("Delete", BookweenPalette.error, FeedTags.MANAGE_DELETE) {
                        open = false
                        owner.onDelete()
                    }
                }
            }
        }
    }
}

@Composable
private fun OwnerRow(label: String, colour: Color, tag: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 12.dp)
            .testTag(tag),
    ) { BookweenLabel(label, 14, colour, FontWeight.W500) }
}

@Composable
private fun Thumbnail(post: PostPreviewDto) {
    Box {
        AsyncImage(
            model = post.thumbnailUrl,
            contentDescription = null, // the title beside it already says what this is
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .fillMaxWidth()
                // aspect-video, and NO corner radius on a phone: the web's
                // `sm:rounded-card` starts at the small breakpoint, so a card
                // that spans the screen has square corners.
                .aspectRatio(FeedCardMetrics.THUMB_RATIO)
                .background(BookweenPalette.surface),
        )
        // bg-black/70, bottom-right, 11px medium — the read time.
        Box(
            Modifier
                .align(Alignment.BottomEnd)
                .padding(8.dp)
                .clip(RoundedCornerShape(4.dp))
                .background(androidx.compose.ui.graphics.Color(0xB3000000))
                .padding(horizontal = 8.dp, vertical = 4.dp),
        ) {
            Label("${post.readMinutes} min", size = 11, colour = BookweenPalette.text, weight = FontWeight.W500)
        }
    }
}

@Composable
private fun Avatar(post: PostPreviewDto) {
    // size-9 (36dp) on the card, against the article header's 40.
    if (post.authorImage != null) {
        AsyncImage(
            model = post.authorImage,
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.size(FeedCardMetrics.AVATAR).clip(CircleShape)
                .background(BookweenPalette.surface),
        )
    } else {
        Box(
            Modifier.size(FeedCardMetrics.AVATAR).clip(CircleShape)
                .background(BookweenPalette.surface),
            contentAlignment = Alignment.Center,
        ) {
            Label(post.authorName.take(1).uppercase(), size = 14, colour = BookweenPalette.text, weight = FontWeight.W600)
        }
    }
}

/**
 * The card's quiet meta line: views, likes, comments, then the date.
 *
 * Each number has its icon, as it does on the site. Without them the row is
 * three bare numbers — "6 1 0" — which says nothing at all about what was
 * counted, and that is what this card shipped as.
 *
 * The icons are `text-text-faint` against `text-text-muted` numbers, a step
 * quieter than the figure they label. That is deliberate on the web too: the
 * icons used to default to accent green and made the stats row as loud as the
 * title above it.
 */
@Composable
private fun Stats(post: PostPreviewDto) {
    Row(
        modifier = Modifier.padding(top = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Stat(BookweenIcons.cardEye, 16.dp, 10.dp, formatFeedCount(post.views))
        Stat(BookweenIcons.cardLike, 12.dp, 12.dp, formatFeedCount(post.likes))
        Stat(BookweenIcons.cardComment, 12.dp, 12.dp, formatFeedCount(post.comments))
        Label("·", size = 11, colour = BookweenPalette.textMuted)
        Stat(BookweenIcons.cardCalendar, 12.dp, 12.dp, post.publishedShort.orEmpty())
    }
}

/**
 * One icon and its figure.
 *
 * The width and height are passed rather than one size because they are not
 * all square on the site: the card's eye is 16x10 and everything else is 12x12.
 */
@Composable
private fun Stat(@DrawableRes icon: Int, width: Dp, height: Dp, value: String) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            painter = painterResource(icon),
            contentDescription = null,
            tint = BookweenPalette.textFaint,
            modifier = Modifier.size(width = width, height = height),
        )
        Label(value, size = 11, colour = BookweenPalette.textMuted, weight = FontWeight.W500)
    }
}

@Composable
private fun Label(
    text: String,
    size: Int,
    colour: androidx.compose.ui.graphics.Color,
    weight: FontWeight = FontWeight.W400,
    top: Int = 0,
    modifier: Modifier = Modifier,
) {
    BasicText(
        // Through ArticleText so a Bengali title, name or topic gets the
        // Bengali face here exactly as it does in an article.
        text = ArticleText.build(listOf(Inline(text)), pairing = BookweenFonts.Interface, baseWeight = weight),
        style = TextStyle(
            fontSize = size.sp,
            lineHeight = (size + 5).sp,
            fontWeight = weight,
            color = colour,
            fontFamily = FontFamily.Default,
        ),
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = if (top > 0) modifier.padding(top = top.dp) else modifier,
    )
}

/** The feed card's own rule (post-card.tsx): thousands as `1.2K`, millions as `1.2M`. */
internal fun formatFeedCount(value: Int): String = when {
    value >= 1_000_000 -> "${trim(value / 1_000_000.0)}M"
    value >= 1_000 -> "${trim(value / 1_000.0)}K"
    else -> value.toString()
}

// `Number((v).toFixed(1))` in JS drops a trailing ".0"; the article page's own
// formatter does NOT, and the two really do differ on the site.
private fun trim(value: Double): String {
    val one = java.math.BigDecimal(value).setScale(1, java.math.RoundingMode.HALF_UP)
    return one.stripTrailingZeros().toPlainString()
}
