package com.bookween.feature.people

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.BadgeDto
import com.bookween.core.network.FollowedWriterDto
import com.bookween.core.network.FollowingResult
import com.bookween.core.network.FriendsResult
import com.bookween.core.network.InterestDto
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.ProfileReadResult
import com.bookween.core.network.PublicProfileDto
import com.bookween.core.network.ReadingStatsDto
import com.bookween.core.network.WritersResult
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class PeopleTest {

    @get:Rule val compose = createComposeRule()

    private fun post(id: String, title: String) = PostPreviewDto(
        id = id, slug = id, title = title, excerpt = null, topic = null, thumbnailUrl = null,
        authorName = "আরিয়ান খান", authorImage = null, authorBadgeSlug = null, readMinutes = 4,
        publishedAt = "2026-08-26T09:00:00.000Z", publishedShort = "26 Aug 2026",
        views = 0, likes = 0, comments = 0, membersOnly = false,
    )

    private fun writer(id: String, name: String, unread: Int = 0, online: Boolean = false) =
        FollowedWriterDto(
            id = id, name = name, initials = "আখ", colour = "avatar-3", image = null,
            code = "code-$id", badgeSlug = "author", isOnline = online, unreadPosts = unread,
        )

    private val ariyan = PublicProfileDto(
        id = "u1", code = "আরিয়ানখান70", name = "আরিয়ান খান", image = null,
        bio = "Writes about rivers.", about = "", location = "Barisal, Bangladesh",
        joinedAt = "2026-01-01T00:00:00.000Z", lastSeenAt = null, isWriter = true,
        badge = BadgeDto("author", "Verified Author", "Bookween has reviewed this publisher's background."),
        followers = 1, isFollowing = false, friendStatus = "none",
        interests = emptyList(), readingStats = null, posts = emptyList(),
    )

    private open class Fake(
        private val writers: WritersResult = WritersResult.Found(emptyList()),
        private val feed: FollowingResult = FollowingResult.Found(emptyList()),
        private val profile: ProfileReadResult = ProfileReadResult.NotFound,
        private val followSucceeds: Boolean = true,
    ) : PeopleSource {
        val followCalls = mutableListOf<Pair<String, Boolean>>()
        var heartbeats = 0
        override suspend fun followingFeed() = feed
        override suspend fun followedWriters() = writers
        override suspend fun profile(code: String) = profile
        override suspend fun setFollowing(userId: String, following: Boolean): Boolean {
            followCalls += userId to following
            return followSucceeds
        }
        override suspend fun heartbeat(): Boolean { heartbeats += 1; return true }

        // The friend half of this interface, recorded rather than answered:
        // these tests are about the following screens, and a fake that
        // silently reported success would let a broken button pass.
        val friendCalls = mutableListOf<Pair<String, Boolean>>()
        override suspend fun friends() = FriendsResult.Failed("no friends list in this test")
        override suspend fun requestFriend(userId: String): String? {
            friendCalls += userId to true
            return null
        }
        override suspend fun removeFriend(userId: String, pendingOnly: Boolean): String? {
            friendCalls += userId to false
            return null
        }
    }

    // ---- following ----

    /**
     * The follow-nobody case is the FIRST state every new account sees, so it
     * is the one this screen must get right. Both empty states are distinct
     * strings on the site and both must be here.
     */
    @Test
    fun `following nobody says so twice, in the site's own words`() {
        compose.setContent { FollowingRoute(Fake()) }
        compose.waitForIdle()

        compose.onNodeWithText("Writers you follow").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Writers you follow will appear here.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Nothing here yet").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(
            "Articles from writers you follow will show up here. Find writers to follow in search.",
        ).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Find writers").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the find-writers button opens search`() {
        var opened = 0
        compose.setContent { FollowingRoute(Fake(), onFindWriters = { opened += 1 }) }
        compose.waitForIdle()

        compose.onNodeWithTag(FollowingTags.FIND_WRITERS).performScrollTo().performClick()
        compose.waitForIdle()

        assertEquals(1, opened)
    }

    /**
     * The strip and the feed are separate reads because their empty states
     * are separate facts: a writer you follow who has published nothing since
     * gives you a full strip and an empty feed.
     */
    @Test
    fun `a full strip and an empty feed are both possible at once`() {
        compose.setContent {
            FollowingRoute(Fake(writers = WritersResult.Found(listOf(writer("w1", "আরিয়ান খান")))))
        }
        compose.waitForIdle()

        compose.onNodeWithTag(FollowingTags.STRIP).assertExists()
        compose.onNodeWithTag(FollowingTags.STRIP_EMPTY).assertDoesNotExist()
        compose.onNodeWithTag(FollowingTags.FEED_EMPTY).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the strip shows unread counts, capped the way the site caps them`() {
        compose.setContent {
            FollowingRoute(
                Fake(
                    writers = WritersResult.Found(
                        listOf(writer("w1", "One", unread = 3), writer("w2", "Two", unread = 250)),
                    ),
                ),
            )
        }
        compose.waitForIdle()

        compose.onNodeWithText("3", useUnmergedTree = true).assertExists()
        compose.onNodeWithText("99+", useUnmergedTree = true).assertExists()
    }

    @Test
    fun `a writer with no unread count carries no badge at all`() {
        compose.setContent {
            FollowingRoute(Fake(writers = WritersResult.Found(listOf(writer("w1", "One")))))
        }
        compose.waitForIdle()

        compose.onNodeWithTag("${FollowingTags.UNREAD}:w1", useUnmergedTree = true).assertDoesNotExist()
    }

    @Test
    fun `only an online writer gets the dot`() {
        compose.setContent {
            FollowingRoute(
                Fake(writers = WritersResult.Found(listOf(writer("on", "On", online = true), writer("off", "Off")))),
            )
        }
        compose.waitForIdle()

        // Unmerged: the dot is inside a clickable column whose semantics
        // merge, so the tag is not on the merged node.
        compose.onNodeWithTag("${FollowingTags.ONLINE}:on", useUnmergedTree = true).assertExists()
        compose.onNodeWithTag("${FollowingTags.ONLINE}:off", useUnmergedTree = true).assertDoesNotExist()
    }

    @Test
    fun `tapping a writer opens their profile by code`() {
        var opened: String? = null
        compose.setContent {
            FollowingRoute(
                Fake(writers = WritersResult.Found(listOf(writer("w1", "One")))),
                onWriter = { opened = it },
            )
        }
        compose.waitForIdle()

        compose.onNodeWithTag("${FollowingTags.WRITER}:w1").performClick()
        compose.waitForIdle()

        assertEquals("code-w1", opened)
    }

    /** A 401 and a 403 are different things and must not become one. */
    @Test
    fun `a dead session signs out and an unverified email goes to the code screen`() {
        var signedOut = 0
        compose.setContent {
            FollowingRoute(
                Fake(writers = WritersResult.NotAuthenticated, feed = FollowingResult.NotAuthenticated),
                onSignedOut = { signedOut += 1 },
            )
        }
        compose.waitForIdle()
        assertEquals(2, signedOut, "both reads report it")
    }

    @Test
    fun `a 403 asks for verification rather than a sign-in`() {
        var verify = 0
        var signedOut = 0
        compose.setContent {
            FollowingRoute(
                Fake(writers = WritersResult.NotVerified, feed = FollowingResult.NotVerified),
                onSignedOut = { signedOut += 1 },
                onNeedsVerification = { verify += 1 },
            )
        }
        compose.waitForIdle()

        assertEquals(2, verify)
        assertEquals(0, signedOut, "a 403 must never sign a reader out")
    }

    // ---- profile ----

    @Test
    fun `a writer's profile shows what the page shows`() {
        compose.setContent {
            ProfileRoute("আরিয়ানখান70", Fake(profile = ProfileReadResult.Found(ariyan)))
        }
        compose.waitForIdle()

        compose.onNodeWithText("আরিয়ান খান").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Writes about rivers.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Barisal, Bangladesh").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("1 follower").performScrollTo().assertIsDisplayed()
        // The badge is an ICON beside the name, as it is on every other
        // surface. It used to be the category's LABEL as an outlined chip on
        // its own line, which is a second badge design and exists nowhere on
        // the site.
        compose.onNodeWithTag(ProfileTags.BADGE).assertIsDisplayed()
    }

    /**
     * The words come from the DB-managed category row, so a reader can find
     * out what a badge MEANS — the whole reason this site's verification is
     * per-category rather than one tick. The web anchors that card under the
     * badge on hover and pins it on a tap; a phone only ever does the second.
     */
    @Test
    fun `tapping the badge says what it means`() {
        compose.setContent {
            ProfileRoute("আরিয়ানখান70", Fake(profile = ProfileReadResult.Found(ariyan)))
        }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.BADGE).performClick()
        compose.waitForIdle()

        compose.onNodeWithText("Verified Author").assertIsDisplayed()
        compose.onNodeWithTag(ProfileTags.BADGE_MEANING)
            .assertTextEquals("Bookween has reviewed this publisher's background.")
    }

    /**
     * A reader's profile is mostly these two sections on the site, and the app
     * drew neither — it ended at "Readers don't publish articles", which is the
     * one line on it that is not their profile.
     */
    @Test
    fun `a reader's profile shows their interests and their reading`() {
        val reader = ariyan.copy(
            isWriter = false,
            badge = null,
            posts = emptyList(),
            interests = listOf(InterestDto("nod-nodi", "নদ-নদী"), InterestDto("history", "History")),
            readingStats = ReadingStatsDto(
                monthArticles = 4,
                monthAvgMinutes = 6.25,
                lifetimeArticles = 31,
                lifetimeAvgMinutes = 5.0,
                readingDaysThisMonth = 3,
            ),
        )
        compose.setContent {
            ProfileRoute("আরিয়ানখান70", Fake(profile = ProfileReadResult.Found(reader)))
        }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.READER_SECTIONS).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("নদ-নদী").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("READING ACTIVITY").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("4").performScrollTo().assertIsDisplayed()
        // One decimal, the site's own formatting.
        compose.onNodeWithText("6.3 min").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("31").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(ProfileTags.READING_DAYS)
            .performScrollTo()
            .assertTextEquals("3 reading days this month")
    }

    /** "1 reading days" is the kind of thing a reader notices and we do not. */
    @Test
    fun `one reading day is a day, not days`() {
        val reader = ariyan.copy(
            isWriter = false,
            badge = null,
            readingStats = ReadingStatsDto(0, 0.0, 0, 0.0, readingDaysThisMonth = 1),
        )
        compose.setContent {
            ProfileRoute("আরিয়ানখান70", Fake(profile = ProfileReadResult.Found(reader)))
        }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.READING_DAYS)
            .performScrollTo()
            .assertTextEquals("1 reading day this month")
    }

    /**
     * An account that has read nothing has no average to state, and a
     * fabricated "0.0 min" would read as a measurement of something.
     */
    @Test
    fun `no reading is a dash, never a zero`() {
        val reader = ariyan.copy(
            isWriter = false,
            badge = null,
            readingStats = ReadingStatsDto(0, 0.0, 0, 0.0, 0),
        )
        compose.setContent {
            ProfileRoute("আরিয়ানখান70", Fake(profile = ProfileReadResult.Found(reader)))
        }
        compose.waitForIdle()

        compose.onAllNodesWithText("—")[0].performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("0.0 min").assertDoesNotExist()
    }

    /** A writer's page draws neither section, and neither does this. */
    @Test
    fun `a writer's profile has no reader sections`() {
        compose.setContent {
            ProfileRoute("আরিয়ানখান70", Fake(profile = ProfileReadResult.Found(ariyan)))
        }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.READER_SECTIONS).assertDoesNotExist()
    }

    /** "1 followers" is the kind of thing a reader notices and nobody fixes. */
    @Test
    fun `the follower count is singular for one and plural for the rest`() {
        compose.setContent {
            ProfileRoute("c", Fake(profile = ProfileReadResult.Found(ariyan.copy(followers = 2))))
        }
        compose.waitForIdle()

        compose.onNodeWithText("2 followers").performScrollTo().assertIsDisplayed()
    }

    /**
     * A reader cannot be followed — the server refuses with "Only writers can
     * be followed", so offering the button would be offering a refusal.
     */
    @Test
    fun `a reader has no follow button and no badge`() {
        val reader = ariyan.copy(isWriter = false, badge = null, name = "Plain Reader")
        compose.setContent { ProfileRoute("c", Fake(profile = ProfileReadResult.Found(reader))) }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.FOLLOW).assertDoesNotExist()
        compose.onNodeWithTag(ProfileTags.BADGE).assertDoesNotExist()
    }

    /** Pessimistic: the label moves on a 2xx and not before. */
    @Test
    fun `following changes the label only when the server agreed`() {
        val fake = Fake(profile = ProfileReadResult.Found(ariyan))
        compose.setContent { ProfileRoute("c", fake) }
        compose.waitForIdle()

        compose.onNodeWithText("Follow").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(ProfileTags.FOLLOW).performClick()
        compose.waitForIdle()

        assertEquals(listOf("u1" to true), fake.followCalls)
        compose.onNodeWithText("Following").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a refused follow leaves the label alone`() {
        val fake = Fake(profile = ProfileReadResult.Found(ariyan), followSucceeds = false)
        compose.setContent { ProfileRoute("c", fake) }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.FOLLOW).performClick()
        compose.waitForIdle()

        assertEquals(1, fake.followCalls.size)
        compose.onNodeWithText("Follow").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a profile code nobody holds says so`() {
        compose.setContent { ProfileRoute("gone", Fake(profile = ProfileReadResult.NotFound)) }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.MISSING).assertExists()
        compose.onNodeWithText("Profile not found").assertIsDisplayed()
    }

    // ---- the avatar tint ----

    /**
     * The server sends a token NAME, not a hex value, so that renaming a
     * colour changes every surface at once. An unknown name must not crash.
     */
    @Test
    fun `every avatar colour the server can send resolves`() {
        val distinct = (1..12).map { avatarColour("avatar-$it") }.toSet()
        assertEquals(12, distinct.size, "two avatar tints collided")
        assertEquals(avatarColour("avatar-99"), avatarColour("nonsense"))
    }
}
