package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenLabel
import com.bookween.core.network.FriendDto
import com.bookween.core.network.FriendRequestDto
import com.bookween.tokens.BookweenPalette

/**
 * Friends, and the requests waiting on an answer.
 *
 * The avatars here fall back to a flat surface tone rather than a per-person
 * colour, and that is not laziness: `getFriends` and `getPendingFriendRequests`
 * send no colour, and hashing one here would give this screen a different
 * colour for the same person from the one every other surface draws. A photo
 * is used when there is one; otherwise initials on one tone.
 *
 * The list exists at all because a read endpoint was added for it: the two
 * server functions behind this screen had no HTTP route, so an app could send
 * a friend request and then had no way to see one waiting — the accept lived
 * only inside a notification row.
 *
 * Requests come first, deliberately: they are the half that is waiting on the
 * reader, and a list that put them under twenty friends would bury them.
 */
@Composable
fun FriendsScreen(
    friends: List<FriendDto>,
    incoming: List<FriendRequestDto>,
    modifier: Modifier = Modifier,
    busyId: String? = null,
    /** True until both lists answer — "No friends yet" is otherwise a guess. */
    loading: Boolean = false,
    onBack: () -> Unit = {},
    onOpen: (code: String) -> Unit = {},
    onAccept: (FriendRequestDto) -> Unit = {},
    onReject: (FriendRequestDto) -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(AccountTags.FRIENDS),
    ) {
        AccountHeader("Friends", onBack)

        if (loading && friends.isEmpty() && incoming.isEmpty()) {
            PersonRowsSkeleton(
                count = 5,
                modifier = Modifier.padding(top = 16.dp),
                horizontalPadding = 20.dp,
                label = "Loading friends",
            )
            return@Column
        }

        if (friends.isEmpty() && incoming.isEmpty()) {
            BookweenLabel(
                "No friends yet. Readers you connect with appear here.",
                14,
                BookweenPalette.textMuted,
                align = TextAlign.Center,
                lineHeight = 21,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 32.dp, vertical = 48.dp)
                    .testTag(AccountTags.FRIENDS_EMPTY),
            )
            return@Column
        }

        LazyColumn(
            modifier = Modifier.fillMaxWidth().weight(1f),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 20.dp),
        ) {
            if (incoming.isNotEmpty()) {
                item(key = "requests") {
                    SectionLabel(
                        if (incoming.size == 1) "1 REQUEST" else "${incoming.size} REQUESTS",
                        modifier = Modifier.padding(top = 16.dp, bottom = 4.dp),
                    )
                }
                items(incoming.size, key = { incoming[it].requesterId }) { index ->
                    val request = incoming[index]
                    PersonRow(
                        name = request.name,
                        initials = request.initials,
                        image = request.image,
                        colour = BookweenPalette.surface,
                        detail = request.mutualCount
                            .takeIf { it > 0 }
                            ?.let { if (it == 1) "1 mutual friend" else "$it mutual friends" },
                        tag = AccountTags.friend(request.requesterId),
                        onClick = {
                            request.profileHref?.substringAfterLast('/')?.let(onOpen)
                        },
                        trailing = {
                            SmallButton(
                                "Confirm",
                                filled = true,
                                tag = AccountTags.accept(request.requesterId),
                                enabled = busyId == null,
                                onClick = { onAccept(request) },
                            )
                            SmallButton(
                                "Delete",
                                filled = false,
                                tag = AccountTags.reject(request.requesterId),
                                enabled = busyId == null,
                                onClick = { onReject(request) },
                            )
                        },
                    )
                }
            }

            if (friends.isNotEmpty()) {
                item(key = "friends") {
                    SectionLabel(
                        if (friends.size == 1) "1 FRIEND" else "${friends.size} FRIENDS",
                        modifier = Modifier.padding(top = 16.dp, bottom = 4.dp),
                    )
                }
                items(friends.size, key = { friends[it].id }) { index ->
                    val friend = friends[index]
                    PersonRow(
                        name = friend.name,
                        initials = friend.initials,
                        image = friend.image,
                        colour = BookweenPalette.surface,
                        detail = if (friend.isOnline) "Active now" else null,
                        tag = AccountTags.friend(friend.id),
                        badgeSlug = friend.badgeSlug,
                        onClick = { friend.profileHref?.substringAfterLast('/')?.let(onOpen) },
                    )
                }
            }
        }
    }
}
