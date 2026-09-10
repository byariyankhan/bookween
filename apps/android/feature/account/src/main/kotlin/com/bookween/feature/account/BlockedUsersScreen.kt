package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenLabel
import com.bookween.core.model.SiteTime
import com.bookween.core.network.BlockedUserDto
import com.bookween.tokens.BookweenPalette

/**
 * Blocked Users — `/settings/blocked`.
 *
 * Only the people THIS account blocked. Someone who blocked you is not listed
 * and must not be: being told you have been blocked is the one thing a block
 * exists to avoid.
 */
@Composable
fun BlockedUsersScreen(
    blocked: List<BlockedUserDto>,
    modifier: Modifier = Modifier,
    busyId: String? = null,
    /** True until the list answers — the empty state is otherwise a guess. */
    loading: Boolean = false,
    error: String? = null,
    onBack: () -> Unit = {},
    onOpen: (BlockedUserDto) -> Unit = {},
    onUnblock: (BlockedUserDto) -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(AccountTags.BLOCKED),
    ) {
        AccountHeader("Blocked Users", onBack)
        if (loading && blocked.isEmpty()) {
            PersonRowsSkeleton(
                count = 3,
                modifier = Modifier.padding(top = 16.dp),
                label = "Loading blocked users",
            )
            return@Column
        }
        if (blocked.isEmpty()) {
            Column(
                modifier = Modifier.fillMaxWidth().padding(24.dp).testTag(AccountTags.BLOCKED_EMPTY),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                BookweenLabel(
                    "You haven't blocked anyone. Blocking someone from their profile stops " +
                        "all contact and removes any connection between you.",
                    13, BookweenPalette.textMuted, lineHeight = 20,
                )
            }
            return@Column
        }

        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .padding(horizontal = 16.dp)
                .navigationBarsPadding(),
        ) {
            item {
                // Said once, here, because it is the thing people get wrong
                // about unblocking: it does not put back the follow, the
                // friendship or the conversation the block removed.
                BookweenLabel(
                    "Blocked people can't message you, follow you or send a friend request. " +
                        "Unblocking does not restore anything the block removed — you would " +
                        "both start again.",
                    13, BookweenPalette.textMuted, lineHeight = 20,
                    modifier = Modifier.padding(vertical = 16.dp),
                )
                error?.let { BookweenLabel(it, 12, BookweenPalette.error, lineHeight = 18) }
            }
            items(blocked.size, key = { blocked[it].id }) { index ->
                val user = blocked[index]
                PersonRow(
                    name = user.name,
                    initials = initialsOf(user.name),
                    image = user.image,
                    colour = BookweenPalette.surface,
                    detail = "Blocked " + SiteTime.shortDate(SiteTime.parse(user.blockedAt)),
                    tag = AccountTags.blocked(user.id),
                    // A blocked person still has a profile, and the row opens
                    // it — the site's does. Blocking is not hiding.
                    onClick = { if (user.code != null) onOpen(user) },
                ) {
                    SmallButton(
                        label = if (busyId == user.id) "…" else "Unblock",
                        filled = false,
                        tag = AccountTags.unblock(user.id),
                        enabled = busyId == null,
                        onClick = { onUnblock(user) },
                    )
                }
            }
        }
    }
}
