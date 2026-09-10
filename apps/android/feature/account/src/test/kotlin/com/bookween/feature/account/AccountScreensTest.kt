package com.bookween.feature.account

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.bookween.core.model.NotificationDto
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.FriendDto
import com.bookween.core.network.FriendRequestDto
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals
import kotlin.test.assertTrue

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class AccountScreensTest {

    @get:Rule val compose = createComposeRule()

    // ---- notifications -----------------------------------------------------

    private fun notification(
        id: String = "n1",
        type: String = "follow",
        isRead: Boolean = false,
        section: String = "today",
        pending: Boolean = false,
        mutual: Int = 0,
        articleTitle: String? = null,
        comment: String? = null,
        code: String = "ariyan70",
    ) = NotificationDto(
        id = id, type = type, actorId = "u2", actorCode = code, actorName = "আরিয়ান খান",
        actorInitials = "আখ", actorColor = "#1e7864", actorImage = null, actorBadgeSlug = null,
        articleId = if (articleTitle != null) "a1" else null, articleTitle = articleTitle,
        commentPreview = comment, createdAt = "2026-09-09T10:00:00Z", time = "2h",
        isRead = isRead, section = section, friendRequestPending = pending, mutualCount = mutual,
    )

    @Test
    fun `an empty list says so rather than showing a spinner forever`() {
        compose.setContent { NotificationsScreen(emptyList()) }
        compose.onNodeWithTag(AccountTags.NOTIFICATIONS_EMPTY).assertIsDisplayed()
        compose.onNodeWithText("Nothing yet.").assertIsDisplayed()
    }

    @Test
    fun `rows are filed under the section the server put them in`() {
        compose.setContent {
            NotificationsScreen(
                listOf(
                    notification("n1", section = "today"),
                    notification("n2", section = "earlier"),
                ),
            )
        }
        compose.onNodeWithText("Today").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Earlier").performScrollTo().assertIsDisplayed()
        // "This Week" has nothing in it, so it is not printed.
        assertTrue(compose.onAllNodesWithText("This Week").fetchSemanticsNodes().isEmpty())
    }

    @Test
    fun `each type says what happened, in its own words`() {
        assertEquals(
            "started following you",
            detailOf(notification(type = "follow")),
        )
        assertEquals(
            "liked your article · “A river runs through it”",
            detailOf(notification(type = "like", articleTitle = "A river runs through it")),
        )
        assertEquals(
            "Your writer verification was approved.",
            detailOf(notification(type = "verification_approved", code = "")),
        )
        // An unknown type still gets a row: this is the only channel there is,
        // so a row nobody drew is a thing the reader never heard about.
        assertEquals("did something on Bookween", detailOf(notification(type = "invented_later")))
    }

    @Test
    fun `a friend request offers its answers only while it is still pending`() {
        compose.setContent {
            NotificationsScreen(
                listOf(
                    notification("n1", type = "friend_request", pending = true, mutual = 3),
                    notification("n2", type = "friend_request", pending = false),
                ),
            )
        }
        compose.onNodeWithTag(AccountTags.confirm("n1")).performScrollTo().assertIsDisplayed()
        // The count lives in the row's one detail line, joined to the
        // sentence — so it is matched as part of it rather than as a node of
        // its own.
        compose.onNodeWithText("3 mutual friends", substring = true)
            .performScrollTo().assertIsDisplayed()
        // The stale one has no buttons: a Cancel there would delete a
        // friendship that has since been accepted.
        assertTrue(compose.onAllNodesWithTag(AccountTags.confirm("n2")).fetchSemanticsNodes().isEmpty())
        assertTrue(compose.onAllNodesWithTag(AccountTags.decline("n2")).fetchSemanticsNodes().isEmpty())
    }

    @Test
    fun `mark all read appears only when something is unread`() {
        compose.setContent { NotificationsScreen(listOf(notification(isRead = false))) }
        compose.onNodeWithTag(AccountTags.NOTIFICATIONS_READ_ALL).assertIsDisplayed()
    }

    @Test
    fun `all read means no mark-all button`() {
        compose.setContent { NotificationsScreen(listOf(notification(isRead = true))) }
        assertTrue(
            compose.onAllNodesWithTag(AccountTags.NOTIFICATIONS_READ_ALL)
                .fetchSemanticsNodes().isEmpty(),
        )
    }

    // ---- friends -----------------------------------------------------------

    private fun friend(id: String, name: String, online: Boolean = false) =
        FriendDto(id, name, "আখ", null, "/id/$id", null, online)

    private fun request(id: String, name: String, mutual: Int = 0) =
        FriendRequestDto(id, name, "আখ", null, "/id/$id", mutual)

    @Test
    fun `requests come first, because they are the half waiting on you`() {
        compose.setContent {
            FriendsScreen(
                friends = listOf(friend("u3", "A friend")),
                incoming = listOf(request("u2", "Someone asking", mutual = 2)),
            )
        }
        compose.onNodeWithText("1 REQUEST").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Someone asking").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("2 mutual friends", substring = true)
            .performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("1 FRIEND").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(AccountTags.accept("u2")).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `an online friend says so and an offline one says nothing`() {
        compose.setContent {
            FriendsScreen(
                friends = listOf(friend("u3", "Online one", online = true), friend("u4", "Quiet one")),
                incoming = emptyList(),
            )
        }
        compose.onNodeWithText("Active now").performScrollTo().assertIsDisplayed()
        assertEquals(
            1,
            compose.onAllNodesWithText("Active now").fetchSemanticsNodes().size,
        )
    }

    @Test
    fun `no friends and no requests is one honest sentence`() {
        compose.setContent { FriendsScreen(friends = emptyList(), incoming = emptyList()) }
        compose.onNodeWithTag(AccountTags.FRIENDS_EMPTY).assertIsDisplayed()
        compose.onNodeWithText("No friends yet. Readers you connect with appear here.")
            .assertIsDisplayed()
    }
}
