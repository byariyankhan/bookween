package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.bookween.core.design.AccentAction
import com.bookween.core.design.BookweenLabel
import com.bookween.core.model.NotificationDto
import com.bookween.core.model.NotificationParser
import com.bookween.tokens.BookweenPalette

/**
 * What happened while the reader was away.
 *
 * The only channel Bookween has: nothing here is emailed, by the founder's
 * decision, so a row this screen does not draw is a thing the reader never
 * learns about. That is why an unknown type still gets a row.
 *
 * The inline Confirm and Decline on a friend request key off
 * `friendRequestPending`, which the server recomputes on every fetch — never
 * off the notification existing. A Cancel on a stale row would delete a
 * friendship that has since been accepted.
 */
@Composable
fun NotificationsScreen(
    notifications: List<NotificationDto>,
    modifier: Modifier = Modifier,
    busyId: String? = null,
    /** True until the notifications answer — "Nothing yet." is otherwise a guess. */
    loading: Boolean = false,
    onBack: () -> Unit = {},
    onOpen: (NotificationDto) -> Unit = {},
    onReadAll: () -> Unit = {},
    onConfirm: (NotificationDto) -> Unit = {},
    onDecline: (NotificationDto) -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(AccountTags.NOTIFICATIONS),
    ) {
        AccountHeader(
            "Notifications",
            onBack,
            trailing = {
                if (notifications.any { !it.isRead }) {
                    AccentAction(
                        "Mark all read",
                        onReadAll,
                        tag = AccountTags.NOTIFICATIONS_READ_ALL,
                        modifier = Modifier.padding(end = 8.dp),
                    )
                }
            },
        )

        if (loading && notifications.isEmpty()) {
            PersonRowsSkeleton(
                count = 6,
                modifier = Modifier.padding(top = 8.dp),
                label = "Loading notifications",
            )
            return@Column
        }

        if (notifications.isEmpty()) {
            BookweenLabel(
                "Nothing yet.",
                14,
                BookweenPalette.textMuted,
                align = TextAlign.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 48.dp)
                    .testTag(AccountTags.NOTIFICATIONS_EMPTY),
            )
            return@Column
        }

        LazyColumn(modifier = Modifier.fillMaxWidth().weight(1f)) {
            for ((section, heading) in NotificationParser.SECTIONS) {
                val rows = notifications.filter { it.section == section }
                if (rows.isEmpty()) continue
                item(key = "section:$section") {
                    BookweenLabel(
                        heading,
                        11,
                        BookweenPalette.textFaint,
                        FontWeight.W700,
                        modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 4.dp),
                    )
                }
                items(rows.size, key = { rows[it].id }) { index ->
                    NotificationRow(
                        notification = rows[index],
                        busy = busyId == rows[index].id,
                        onOpen = onOpen,
                        onConfirm = onConfirm,
                        onDecline = onDecline,
                    )
                }
            }
        }
    }
}

@Composable
private fun NotificationRow(
    notification: NotificationDto,
    busy: Boolean,
    onOpen: (NotificationDto) -> Unit,
    onConfirm: (NotificationDto) -> Unit,
    onDecline: (NotificationDto) -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(
                if (notification.isRead) BookweenPalette.canvas
                else BookweenPalette.accent.copy(alpha = 0.06f),
            )
            .padding(horizontal = 16.dp, vertical = 4.dp),
    ) {
        PersonRow(
            name = notification.actorName,
            initials = notification.actorInitials,
            image = notification.actorImage,
            colour = avatarColour(notification.actorColor),
            detail = detailOf(notification),
            tag = AccountTags.notification(notification.id),
            // The site draws it here too (notifications-system.tsx). The
            // payload has carried `badgeSlug` all along and this row ignored
            // it, which is why a verified writer's follow looked like anyone
            // else's.
            badgeSlug = notification.actorBadgeSlug,
            onClick = { onOpen(notification) },
            trailing = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    BookweenLabel(notification.time, 11, BookweenPalette.textFaint)
                    if (!notification.isRead) {
                        Box(
                            modifier = Modifier
                                .padding(start = 8.dp)
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(BookweenPalette.accent),
                        )
                    }
                }
            },
        )

        // Only while the request is STILL pending, which the server recomputes
        // every fetch. A notification is a historical record; the request it
        // announced may have been answered since.
        if (notification.type == "friend_request" && notification.friendRequestPending) {
            Row(
                modifier = Modifier.padding(start = 56.dp, bottom = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                SmallButton(
                    "Confirm",
                    filled = true,
                    tag = AccountTags.confirm(notification.id),
                    enabled = !busy,
                    onClick = { onConfirm(notification) },
                )
                SmallButton(
                    "Delete",
                    filled = false,
                    tag = AccountTags.decline(notification.id),
                    enabled = !busy,
                    onClick = { onDecline(notification) },
                )
            }
        }
    }
}

/**
 * The line under a name.
 *
 * The sentence, then whatever the notification is about — an article's title,
 * a comment's opening words. A mutual-friend count is appended only when the
 * server computed one, because it is real or it is absent.
 */
internal fun detailOf(notification: NotificationDto): String {
    val sentence = NotificationParser.sentence(notification)
    val subject = notification.commentPreview?.takeIf { it.isNotBlank() }
        ?: notification.articleTitle?.takeIf { it.isNotBlank() }
    val mutual = notification.mutualCount
        .takeIf { it > 0 && notification.type == "friend_request" && notification.friendRequestPending }
        ?.let { if (it == 1) "1 mutual friend" else "$it mutual friends" }
    return listOfNotNull(sentence, subject?.let { "“$it”" }, mutual).joinToString(" · ")
}
