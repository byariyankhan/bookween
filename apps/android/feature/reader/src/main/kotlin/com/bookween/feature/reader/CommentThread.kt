package com.bookween.feature.reader

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.HorizontalDivider
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.core.model.CommentDto
import com.bookween.tokens.BookweenPalette

/**
 * The thread under an article.
 *
 * A thread is drawn WHOLE — the server sends every reply with its top-level
 * comment, because paging inside one cuts a conversation in half — so "load
 * more" only ever asks for more threads, never for more of a conversation
 * already on screen.
 */
@Composable
internal fun CommentThread(
    comments: List<CommentDto>,
    totalCount: Int,
    modifier: Modifier = Modifier,
    hasMore: Boolean = false,
    loadingMore: Boolean = false,
    signedIn: Boolean = true,
    draft: String = "",
    replyingTo: CommentDto? = null,
    posting: Boolean = false,
    error: String? = null,
    onDraft: (String) -> Unit = {},
    onPost: () -> Unit = {},
    onReply: (CommentDto?) -> Unit = {},
    onLike: (CommentDto) -> Unit = {},
    onDelete: (CommentDto) -> Unit = {},
    onLoadMore: () -> Unit = {},
    onProfile: (String) -> Unit = {},
    onSignIn: () -> Unit = {},
) {
    Column(modifier = modifier.fillMaxWidth().testTag(ReaderTags.THREAD)) {
        HorizontalDivider(
            modifier = Modifier.padding(vertical = 16.dp),
            thickness = 1.dp,
            color = BookweenPalette.border,
        )
        BookweenLabel(
            if (totalCount == 1) "1 comment" else "$totalCount comments",
            16,
            BookweenPalette.text,
            FontWeight.W700,
        )

        Composer(
            signedIn = signedIn,
            draft = draft,
            replyingTo = replyingTo,
            posting = posting,
            error = error,
            onDraft = onDraft,
            onPost = onPost,
            onCancelReply = { onReply(null) },
            onSignIn = onSignIn,
        )

        if (comments.isEmpty()) {
            BookweenLabel(
                "No comments yet.",
                14,
                BookweenPalette.textMuted,
                modifier = Modifier.padding(vertical = 20.dp),
            )
        }

        for (comment in comments) {
            CommentRow(comment, onReply, onLike, onDelete, onProfile)
            for (reply in comment.replies) {
                CommentRow(
                    reply,
                    onReply,
                    onLike,
                    onDelete,
                    onProfile,
                    modifier = Modifier.padding(start = 40.dp),
                )
            }
        }

        if (hasMore) {
            Box(
                modifier = Modifier
                    .padding(top = 8.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.ControlRadius))
                    .clickable(enabled = !loadingMore, onClick = onLoadMore)
                    .padding(vertical = 12.dp)
                    .testTag(ReaderTags.COMMENT_MORE),
                contentAlignment = Alignment.Center,
            ) {
                BookweenLabel(
                    if (loadingMore) "Loading…" else "Load more comments",
                    13,
                    BookweenPalette.textSecondary,
                    FontWeight.W600,
                )
            }
        }
    }
}

@Composable
private fun Composer(
    signedIn: Boolean,
    draft: String,
    replyingTo: CommentDto?,
    posting: Boolean,
    error: String?,
    onDraft: (String) -> Unit,
    onPost: () -> Unit,
    onCancelReply: () -> Unit,
    onSignIn: () -> Unit,
) {
    if (!signedIn) {
        Box(
            modifier = Modifier
                .padding(top = 12.dp)
                .fillMaxWidth()
                .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.ControlRadius))
                .clickable(onClick = onSignIn)
                .padding(vertical = 14.dp)
                .testTag(ReaderTags.SIGN_IN_TO_COMMENT),
            contentAlignment = Alignment.Center,
        ) {
            // Shown rather than hidden, the site's own convention for Follow
            // and Message too: a signed-out reader sees what the product does
            // and is taken to sign in, not left wondering where it went.
            BookweenLabel("Sign in to comment", 14, BookweenPalette.accentBright, FontWeight.W600)
        }
        return
    }

    Column(modifier = Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (replyingTo != null) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                BookweenLabel(
                    "Replying to ${replyingTo.user.name}",
                    12,
                    BookweenPalette.textMuted,
                    modifier = Modifier.weight(1f),
                )
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .clickable(onClick = onCancelReply)
                        .padding(horizontal = 8.dp, vertical = 4.dp),
                ) { BookweenLabel("Cancel", 12, BookweenPalette.accentBright, FontWeight.W600) }
            }
        }
        Row(verticalAlignment = Alignment.Bottom) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 44.dp)
                    .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                    .background(BookweenPalette.input)
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.ControlRadius))
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                if (draft.isEmpty()) {
                    BookweenLabel(
                        if (replyingTo != null) "Write a reply…" else "Add a comment…",
                        14,
                        BookweenPalette.textMuted,
                    )
                }
                BasicTextField(
                    value = draft,
                    onValueChange = onDraft,
                    textStyle = TextStyle(
                        fontSize = 14.sp,
                        lineHeight = 20.sp,
                        color = BookweenPalette.text,
                    ),
                    cursorBrush = SolidColor(BookweenPalette.accent),
                    modifier = Modifier.fillMaxWidth().testTag(ReaderTags.COMMENT_FIELD),
                )
            }
            val live = draft.isNotBlank() && !posting
            Box(
                modifier = Modifier
                    .padding(start = 8.dp)
                    .size(44.dp)
                    .clip(CircleShape)
                    .background(BookweenPalette.accent.copy(alpha = if (live) 1f else 0.4f))
                    .clickable(enabled = live, onClick = onPost)
                    .semantics { contentDescription = "Post comment" }
                    .testTag(ReaderTags.COMMENT_SEND),
                contentAlignment = Alignment.Center,
            ) { BookweenLabel("→", 18, BookweenPalette.accentContrast, FontWeight.W700) }
        }
        error?.let {
            BookweenLabel(
                it,
                12,
                BookweenPalette.error,
                modifier = Modifier.testTag(ReaderTags.COMMENT_ERROR),
            )
        }
    }
}

@Composable
private fun CommentRow(
    comment: CommentDto,
    onReply: (CommentDto?) -> Unit,
    onLike: (CommentDto) -> Unit,
    onDelete: (CommentDto) -> Unit,
    onProfile: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(top = 16.dp)
            .testTag(ReaderTags.comment(comment.id)),
        verticalAlignment = Alignment.Top,
    ) {
        CommenterAvatar(comment, onProfile)
        Column(modifier = Modifier.weight(1f).padding(start = 10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                BookweenLabel(
                    comment.user.name,
                    13,
                    BookweenPalette.text,
                    FontWeight.W600,
                    modifier = Modifier
                        .then(
                            comment.user.profileHref?.let { href ->
                                Modifier.clickable { onProfile(href.substringAfterLast('/')) }
                            } ?: Modifier,
                        ),
                )
                if (comment.user.badgeSlug != null) {
                    Box(
                        modifier = Modifier
                            .padding(start = 4.dp)
                            .size(12.dp)
                            .clip(CircleShape)
                            .background(BookweenPalette.accent)
                            .semantics { contentDescription = "Verified publisher" },
                    )
                }
                BookweenLabel(
                    " · ${comment.timestamp}",
                    11,
                    BookweenPalette.textFaint,
                )
            }
            BookweenLabel(
                comment.body,
                14,
                BookweenPalette.body,
                lineHeight = 21,
                modifier = Modifier.padding(top = 4.dp),
            )
            Row(
                modifier = Modifier.padding(top = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .clickable { onLike(comment) }
                        .padding(vertical = 4.dp, horizontal = 2.dp)
                        .semantics {
                            contentDescription = if (comment.isLiked) "Unlike comment" else "Like comment"
                        }
                        .testTag(ReaderTags.commentLike(comment.id)),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Image(
                        painter = painterResource(BookweenIcons.thumbsUp),
                        contentDescription = null,
                        colorFilter = ColorFilter.tint(
                            if (comment.isLiked) BookweenPalette.accentBright
                            else BookweenPalette.textFaint,
                        ),
                        modifier = Modifier.size(14.dp),
                    )
                    if (comment.likeCount > 0) {
                        BookweenLabel(
                            formatEngagementCount(comment.likeCount),
                            12,
                            if (comment.isLiked) BookweenPalette.accentBright
                            else BookweenPalette.textFaint,
                        )
                    }
                }
                // A reply to a reply is refused server-side, so a nested one
                // is not offered here either rather than offered and rejected.
                if (comment.parentId == null) {
                    Action("Reply", ReaderTags.commentReply(comment.id)) { onReply(comment) }
                }
                if (comment.isOwn) {
                    Action("Delete", ReaderTags.commentDelete(comment.id), BookweenPalette.error) {
                        onDelete(comment)
                    }
                }
            }
        }
    }
}

@Composable
private fun Action(
    label: String,
    tag: String,
    colour: Color = BookweenPalette.textFaint,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 4.dp, horizontal = 2.dp)
            .testTag(tag),
    ) { BookweenLabel(label, 12, colour, FontWeight.W600) }
}

@Composable
private fun CommenterAvatar(comment: CommentDto, onProfile: (String) -> Unit) {
    val clickable = comment.user.profileHref?.let { href ->
        Modifier.clickable { onProfile(href.substringAfterLast('/')) }
    } ?: Modifier
    if (comment.user.image != null) {
        AsyncImage(
            model = comment.user.image,
            contentDescription = null,
            modifier = Modifier.size(32.dp).clip(CircleShape).then(clickable),
        )
    } else {
        Box(
            modifier = Modifier
                .size(32.dp)
                .clip(CircleShape)
                .background(avatarColour(comment.user.color))
                .then(clickable),
            contentAlignment = Alignment.Center,
        ) {
            BookweenLabel(comment.user.initials, 12, BookweenPalette.text, FontWeight.W600)
        }
    }
}

/**
 * The palette slot the server named — `avatar-1` … `avatar-12`.
 *
 * Resolved against the generated tokens rather than hashed again here: the
 * server decides a person's colour so every client draws the same one, and a
 * second hash would give the app its own answer.
 */
internal fun avatarColour(slot: String): Color = when (slot.removePrefix("avatar-")) {
    "1" -> BookweenPalette.avatar1
    "2" -> BookweenPalette.avatar2
    "3" -> BookweenPalette.avatar3
    "4" -> BookweenPalette.avatar4
    "5" -> BookweenPalette.avatar5
    "6" -> BookweenPalette.avatar6
    "7" -> BookweenPalette.avatar7
    "8" -> BookweenPalette.avatar8
    "9" -> BookweenPalette.avatar9
    "10" -> BookweenPalette.avatar10
    "11" -> BookweenPalette.avatar11
    "12" -> BookweenPalette.avatar12
    // A literal hex, which is what the conversation list sends instead.
    else -> runCatching { Color(android.graphics.Color.parseColor(slot)) }
        .getOrDefault(BookweenPalette.surface)
}
