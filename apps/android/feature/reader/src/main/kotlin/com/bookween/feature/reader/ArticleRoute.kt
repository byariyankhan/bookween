package com.bookween.feature.reader

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.ArticleText
import com.bookween.core.design.BookweenFonts
import com.bookween.core.model.ArticleDto
import com.bookween.core.model.Inline
import androidx.compose.runtime.rememberCoroutineScope
import com.bookween.core.model.CommentDto
import com.bookween.core.model.CommentPageDto
import com.bookween.core.network.ArticleResult
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.BookmarkResult
import com.bookween.core.network.CommentsResult
import com.bookween.core.network.EngagementSource
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.PostCommentResult
import com.bookween.core.network.ReactionResult
import kotlinx.coroutines.launch
import com.bookween.tokens.BookweenPalette

/** What the reader screen can be showing. */
sealed interface ArticleUiState {
    data object Loading : ArticleUiState
    data class Content(val article: Article) : ArticleUiState

    /**
     * Something went wrong, said in words a reader can act on.
     *
     * [retryable] is the difference between a button and an apology: a dropped
     * connection is worth trying again, a deleted article is not.
     */
    data class Error(val message: String, val retryable: Boolean) : ArticleUiState
}

/**
 * An article, fetched and drawn.
 *
 * The screen composable stays dumb — [ArticleScreen] takes an [Article] and
 * knows nothing about HTTP — so it can be tested at any state without a server,
 * and this holds the loading.
 */
@Composable
fun ArticleRoute(
    slugOrId: String,
    source: ArticleSource,
    modifier: Modifier = Modifier,
    engagement: EngagementSource? = null,
    people: PeopleSource? = null,
    signedIn: Boolean = false,
    onBack: () -> Unit = {},
    onShare: (url: String, title: String) -> Unit = { _, _ -> },
    onProfile: (String) -> Unit = {},
    onSignIn: () -> Unit = {},
    /**
     * How to draw one Related Articles card. See [ArticleScreen]: the one card
     * lives in a module that depends on this one, so it arrives as a slot.
     */
    relatedCard: (@Composable (com.bookween.core.model.PostPreviewDto) -> Unit)? = null,
) {
    val scope = rememberCoroutineScope()
    var state: ArticleUiState by remember(slugOrId) { mutableStateOf(ArticleUiState.Loading) }
    var attempt by remember(slugOrId) { mutableStateOf(0) }
    var comments by remember(slugOrId) { mutableStateOf<CommentState?>(null) }
    var busy by remember(slugOrId) { mutableStateOf(false) }

    LaunchedEffect(slugOrId, attempt) {
        state = ArticleUiState.Loading
        val result = source.article(slugOrId)
        state = result.toUiState()
        val dto = (result as? ArticleResult.Found)?.article ?: return@LaunchedEffect
        // The article payload already carries the first page of the thread, so
        // it draws without a second request — and the number in the bar is the
        // thread's own total rather than a count computed twice.
        comments = dto.comments?.let { CommentState(page = it) }
        // Recorded, not reported: the server decides whether a view counts (a
        // teaser glance and the author's own read do not), and a reader is not
        // told either way.
        engagement?.countView(dto.id)
    }

    fun update(block: (Article) -> Article) {
        val current = (state as? ArticleUiState.Content)?.article ?: return
        state = ArticleUiState.Content(block(current))
    }

    when (val current = state) {
        is ArticleUiState.Content -> ArticleScreen(
            article = current.article,
            modifier = modifier,
            relatedCard = relatedCard,
            // Reading is engagement too, and until now the only kind this app
            // never reported.
            readReporter = engagement,
            comments = comments,
            signedIn = signedIn,
            busy = busy,
            onBack = onBack,
            onShare = {
                val article = current.article
                // The canonical URL the SERVER built. Assembling one from the
                // slug here would eventually disagree with it.
                article.shareUrl?.let { url ->
                    onShare(url, article.title)
                    scope.launch { engagement?.countShare(article.id) }
                }
            },
            onLike = {
                if (!signedIn) return@ArticleScreen onSignIn()
                val article = current.article
                val next = if (article.reaction == "like") null else "like"
                busy = true
                scope.launch {
                    // Pessimistic, unlike the web's optimistic version: the
                    // reply carries the article's real like count, and a
                    // number that moves and then moves back is worse on a
                    // phone than one that moves a moment later.
                    when (val result = engagement?.react(article.id, next)) {
                        is ReactionResult.Applied -> update {
                            it.copy(reaction = result.value, likeCount = result.likeCount)
                        }
                        ReactionResult.NotAuthenticated -> onSignIn()
                        else -> Unit
                    }
                    busy = false
                }
            },
            onBookmark = {
                if (!signedIn) return@ArticleScreen onSignIn()
                val article = current.article
                busy = true
                scope.launch {
                    when (val result = engagement?.setBookmarked(article.id, !article.isBookmarked)) {
                        is BookmarkResult.Set -> update { it.copy(isBookmarked = result.bookmarked) }
                        BookmarkResult.NotAuthenticated -> onSignIn()
                        else -> Unit
                    }
                    busy = false
                }
            },
            onFollow = {
                if (!signedIn) return@ArticleScreen onSignIn()
                val article = current.article
                val wanted = !article.isFollowingAuthor
                busy = true
                scope.launch {
                    if (people?.setFollowing(article.authorId, wanted) == true) {
                        update { it.copy(isFollowingAuthor = wanted) }
                    }
                    busy = false
                }
            },
            onProfile = onProfile,
            onSignIn = onSignIn,
            comment = CommentActions(
                onDraft = { text -> comments = comments?.copy(draft = text, error = null) },
                onReply = { target -> comments = comments?.copy(replyingTo = target) },
                onPost = {
                    val thread = comments ?: return@CommentActions
                    val body = thread.draft.trim()
                    if (body.isEmpty()) return@CommentActions
                    comments = thread.copy(posting = true, error = null)
                    scope.launch {
                        val result = engagement?.postComment(
                            current.article.id,
                            body,
                            thread.replyingTo?.id,
                        )
                        comments = when (result) {
                            is PostCommentResult.Posted -> thread.copy(
                                page = insert(thread.page, result.comment),
                                draft = "",
                                replyingTo = null,
                                posting = false,
                            )
                            is PostCommentResult.Refused ->
                                thread.copy(posting = false, error = result.message)
                            is PostCommentResult.RateLimited -> thread.copy(
                                posting = false,
                                error = "Too many comments just now — wait a moment.",
                            )
                            is PostCommentResult.Offline -> thread.copy(
                                posting = false,
                                error = "You appear to be offline. Nothing was posted.",
                            )
                            PostCommentResult.NotAuthenticated -> {
                                onSignIn()
                                thread.copy(posting = false)
                            }
                            else -> thread.copy(posting = false, error = "Couldn't post that comment.")
                        }
                    }
                },
                onLike = { comment ->
                    if (!signedIn) return@CommentActions onSignIn()
                    val wanted = !comment.isLiked
                    scope.launch {
                        if (engagement?.likeComment(comment.id, wanted) == true) {
                            comments = comments?.let { thread ->
                                thread.copy(page = relike(thread.page, comment.id, wanted))
                            }
                        }
                    }
                },
                onDelete = { comment ->
                    scope.launch {
                        if (engagement?.deleteComment(comment.id) == true) {
                            comments = comments?.let { thread ->
                                thread.copy(page = remove(thread.page, comment.id))
                            }
                        }
                    }
                },
                onLoadMore = {
                    val thread = comments ?: return@CommentActions
                    comments = thread.copy(loadingMore = true)
                    scope.launch {
                        val next = engagement?.comments(
                            current.article.id,
                            offset = thread.page.comments.size,
                        )
                        comments = when (next) {
                            is CommentsResult.Found -> thread.copy(
                                page = thread.page.copy(
                                    comments = thread.page.comments + next.page.comments,
                                    totalCount = next.page.totalCount,
                                    threadCount = next.page.threadCount,
                                ),
                                loadingMore = false,
                            )
                            else -> thread.copy(loadingMore = false)
                        }
                    }
                },
            ),
        )

        ArticleUiState.Loading -> Centered(modifier) {
            CircularProgressIndicator(
                color = BookweenPalette.accentBright,
                modifier = Modifier.testTag(ReaderTags.LOADING),
            )
        }

        is ArticleUiState.Error -> Centered(modifier) {
            Message(current.message)
            if (current.retryable) {
                TextButton(
                    onClick = { attempt += 1 },
                    modifier = Modifier.testTag(ReaderTags.RETRY),
                ) {
                    Message("Try again", weight = FontWeight.W600, colour = BookweenPalette.accentBright)
                }
            }
        }
    }
}

@Composable
private fun Centered(modifier: Modifier, content: @Composable () -> Unit) {
    Scaffold(modifier = modifier.fillMaxSize(), containerColor = BookweenPalette.canvas) { insets ->
        Column(
            modifier = Modifier.fillMaxSize().padding(insets).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) { content() }
    }
}

@Composable
private fun Message(
    text: String,
    weight: FontWeight = FontWeight.W400,
    colour: androidx.compose.ui.graphics.Color = BookweenPalette.textSecondary,
) {
    BasicText(
        // Through ArticleText even here: an error about a Bengali article is
        // itself often Bengali, and it deserves the Bengali face too.
        text = ArticleText.build(
            listOf(Inline(text)),
            pairing = BookweenFonts.Interface,
            baseWeight = weight,
        ),
        style = TextStyle(fontSize = 15.sp, lineHeight = 22.sp, color = colour, textAlign = TextAlign.Center),
    )
}

/**
 * What each result says to a reader.
 *
 * The wording is the point. "Something went wrong" tells someone nothing and
 * leaves them tapping; each of these says what happened and whether waiting
 * will help.
 */
internal fun ArticleResult.toUiState(): ArticleUiState = when (this) {
    is ArticleResult.Found -> ArticleUiState.Content(article.toArticle())
    ArticleResult.NotFound ->
        ArticleUiState.Error("This article isn't available.", retryable = false)
    ArticleResult.NotAuthenticated ->
        ArticleUiState.Error("Sign in to read this.", retryable = false)
    ArticleResult.NotVerified ->
        ArticleUiState.Error("Verify your email address to read this.", retryable = false)
    is ArticleResult.RateLimited -> ArticleUiState.Error(
        retryAfterSeconds?.let { "Too many requests. Try again in $it seconds." }
            ?: "Too many requests. Try again shortly.",
        retryable = true,
    )
    is ArticleResult.Offline ->
        ArticleUiState.Error("You appear to be offline.", retryable = true)
    is ArticleResult.Failed ->
        ArticleUiState.Error("Bookween couldn't load this article.", retryable = true)
}

/**
 * The wire type becomes the screen's type.
 *
 * `publishedDate` rather than `publishedAt`: the server's formatted string is
 * used until there is a locale-aware formatter, because showing a raw ISO
 * instant to a reader is worse than showing an en-US date. The instant is on
 * the DTO for when that formatter exists.
 */
internal fun ArticleDto.toArticle(): Article = Article(
    id = id,
    title = title,
    authorName = authorName,
    authorBadge = authorBadgeSlug,
    publishedAt = publishedDate,
    readMinutes = readMinutes,
    viewCount = viewCount,
    coverImageUrl = coverImageUrl,
    coverImageAlt = coverImageAlt,
    coverImageCredit = coverImageCredit,
    content = content,
    authorId = authorId,
    authorCode = authorCode,
    authorImage = authorImage,
    suggested = suggested,
    shareUrl = shareUrl,
    likeCount = likeCount ?: 0,
    commentCount = commentCount,
    isBookmarked = isBookmarked,
    reaction = reaction,
    isFollowingAuthor = isFollowingAuthor,
    isAuthor = isAuthor,
)


/**
 * A new comment, put where it belongs.
 *
 * A reply joins its parent's replies; a top-level comment goes to the FRONT,
 * because the default order is newest first and a comment that appeared at the
 * bottom of a long thread would look like it had not posted.
 */
internal fun insert(page: CommentPageDto, comment: CommentDto): CommentPageDto {
    val parentId = comment.parentId
    if (parentId == null) {
        return page.copy(
            comments = listOf(comment) + page.comments,
            totalCount = page.totalCount + 1,
            threadCount = page.threadCount + 1,
        )
    }
    return page.copy(
        comments = page.comments.map { thread ->
            if (thread.id == parentId) thread.copy(replies = thread.replies + comment) else thread
        },
        totalCount = page.totalCount + 1,
    )
}

/** A like moved locally, once the server has agreed to it. */
internal fun relike(page: CommentPageDto, commentId: String, liked: Boolean): CommentPageDto {
    fun apply(comment: CommentDto): CommentDto = when {
        comment.id == commentId -> comment.copy(
            isLiked = liked,
            likeCount = (comment.likeCount + if (liked) 1 else -1).coerceAtLeast(0),
        )
        else -> comment.copy(replies = comment.replies.map(::apply))
    }
    return page.copy(comments = page.comments.map(::apply))
}

/**
 * A deleted comment, gone from the thread.
 *
 * Deleting a top-level comment takes its replies with it — which is what the
 * server does too, so leaving orphans on screen would be the app disagreeing
 * with the row it just changed.
 */
internal fun remove(page: CommentPageDto, commentId: String): CommentPageDto {
    val top = page.comments.firstOrNull { it.id == commentId }
    if (top != null) {
        return page.copy(
            comments = page.comments.filterNot { it.id == commentId },
            totalCount = (page.totalCount - 1 - top.replies.size).coerceAtLeast(0),
            threadCount = (page.threadCount - 1).coerceAtLeast(0),
        )
    }
    return page.copy(
        comments = page.comments.map { thread ->
            thread.copy(replies = thread.replies.filterNot { it.id == commentId })
        },
        totalCount = (page.totalCount - 1).coerceAtLeast(0),
    )
}
