package com.bookween.feature.people

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.BadgeDto
import com.bookween.core.network.FollowedWriterDto
import com.bookween.core.network.FollowingResult
import com.bookween.core.network.FriendsResult
import com.bookween.core.network.InterestDto
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.AvatarResult
import com.bookween.core.network.OptionsResult
import com.bookween.core.network.ProfileCodeResult
import com.bookween.core.network.ProfileResult
import com.bookween.core.network.ProfileSource
import com.bookween.core.network.SaveResult
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.ProfileReadResult
import com.bookween.core.network.PublicProfileDto
import com.bookween.core.network.SeriesSummaryDto
import com.bookween.core.network.ServiceItemDto
import com.bookween.core.network.ReadingStatsDto
import com.bookween.core.network.WritersResult
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
// Robolectric's default screen is 320x470 at density 1, which no phone is.
// The profile's tab row sits below 470px on a writer with a membership card,
// and `performScrollTo` on a tab scrolls the tab ROW (its nearest scrollable)
// rather than the list under it — so the tap landed off-screen and the shelf
// never changed. A real phone's size is the honest fixture.
@Config(qualifiers = "w360dp-h800dp")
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
        interests = emptyList(), readingStats = null,
        membershipPriceUsdCents = null, services = emptyList(), servicesLabel = "Services",
        series = emptyList(), viewerMembership = "none", checkoutAvailable = false,
        posts = emptyList(),
    )

    private open class Fake(
        private val writers: WritersResult = WritersResult.Found(emptyList()),
        private val feed: FollowingResult = FollowingResult.Found(emptyList()),
        private val profile: ProfileReadResult = ProfileReadResult.NotFound,
        private val followSucceeds: Boolean = true,
        /**
         * What the server says the relationship became.
         *
         * Null is a refusal, which is what most of these tests want — a fake
         * that silently reported success would let a broken button pass. The
         * friend-flow tests below pass the real answer instead, because they
         * are about what the screen does with it.
         */
        private val friendNext: String? = null,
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
            return friendNext
        }
        override suspend fun removeFriend(userId: String, pendingOnly: Boolean): String? {
            friendCalls += userId to false
            return friendNext
        }
    }

    /**
     * The reader's own answers, recorded rather than sent.
     *
     * Only what this screen writes is answered; everything else fails loudly,
     * so a screen that started calling one of them would be caught rather
     * than quietly succeeding against a fake that says yes to everything.
     */
    private class FakeProfiles : ProfileSource {
        val prices = mutableListOf<Int?>()
        override suspend fun saveMembershipPrice(cents: Int?): SaveResult {
            prices += cents
            return SaveResult.Saved
        }

        override suspend fun profile() = ProfileResult.Failed("not used in these tests")
        override suspend fun saveInterests(slugs: List<String>) = SaveResult.Saved
        override suspend fun saveLanguages(ids: List<String>) = SaveResult.Saved
        override suspend fun saveLocation(countryCode: String, regionCode: String) = SaveResult.Saved
        override suspend fun saveAbout(bio: String, about: String) = SaveResult.Saved
        override suspend fun profileCode() = ProfileCodeResult.Failed("not used in these tests")
        override suspend fun uploadAvatar(bytes: ByteArray, filename: String, mimeType: String) =
            AvatarResult.Failed("not used in these tests")
        override suspend fun setAvatar(url: String?) = SaveResult.Saved
        override suspend fun setName(name: String) = SaveResult.Saved
        override suspend fun mutedNotifications() = emptyList<String>()
        override suspend fun saveMutedNotifications(types: List<String>) = SaveResult.Saved
        override suspend fun categories() = emptyList<TaxonomyEntryDto>()
        override suspend fun countries() = OptionsResult.Failed("not used in these tests")
        override suspend fun regions(countryCode: String) = OptionsResult.Failed("not used in these tests")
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

        // BY TAG: the name is on screen twice now, and correctly — the row
        // above the profile carries it as the title, the way the page's
        // mobile header does, and the header itself carries it as the h1.
        compose.onNodeWithTag(ProfileTags.NAME).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Writes about rivers.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Barisal, Bangladesh").performScrollTo().assertIsDisplayed()
        // A writer's counts are a stat block, not a sentence.
        compose.onNodeWithTag(ProfileTags.FOLLOWERS).performScrollTo().assertIsDisplayed()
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

    /**
     * A reader has NO follower count, because the reader page has none.
     *
     * The app drew one — "2 followers" under the name — which is a number the
     * site does not show on that layout at all. Followers are a writer's
     * public stat; a reader's profile is their interests and their reading.
     */
    @Test
    fun `a reader's profile carries no follower count`() {
        val reader = ariyan.copy(isWriter = false, badge = null, followers = 2)
        compose.setContent {
            ProfileRoute("c", Fake(profile = ProfileReadResult.Found(reader)))
        }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.FOLLOWERS).assertDoesNotExist()
        compose.onNodeWithText("2 followers").assertDoesNotExist()
        compose.onNodeWithText("Followers").assertDoesNotExist()
    }

    /**
     * A writer's two stats, and ONLY these two. How many people follow them
     * is public; how many they follow is nobody's business, and the page has
     * no query for it.
     */
    @Test
    fun `a writer shows Articles and Followers, never Following`() {
        val writer = ariyan.copy(
            followers = 12,
            posts = listOf(post("a", "One"), post("b", "Two"), post("c", "Three")),
        )
        compose.setContent {
            ProfileRoute("c", Fake(profile = ProfileReadResult.Found(writer)))
        }
        compose.waitForIdle()

        // BY TAG: "Articles" is on screen twice and both are right — the
        // stat's label and the first tab's.
        compose.onNodeWithTag(ProfileTags.ARTICLES).performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(ProfileTags.FOLLOWERS).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("3").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("12").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Following").assertDoesNotExist()
    }

    // ---- the writer layout's five shelves ------------------------------

    private fun writerWith(
        posts: List<PostPreviewDto> = emptyList(),
        services: List<ServiceItemDto> = emptyList(),
        servicesLabel: String = "Services",
        series: List<SeriesSummaryDto> = emptyList(),
        price: Int? = null,
        viewerMembership: String = "none",
        about: String = "",
        checkoutAvailable: Boolean = true,
    ) = ariyan.copy(
        posts = posts, services = services, servicesLabel = servicesLabel, series = series,
        membershipPriceUsdCents = price, viewerMembership = viewerMembership, about = about,
        checkoutAvailable = checkoutAvailable,
    )

    private fun show(profile: PublicProfileDto, isSelf: Boolean = false) {
        compose.setContent {
            ProfileRoute(
                "c",
                Fake(profile = ProfileReadResult.Found(profile)),
                myCode = if (isSelf) profile.code else null,
            )
        }
        compose.waitForIdle()
    }

    /**
     * The Articles and Member-only tabs are ONE list split by each card's own
     * `membersOnly`, exactly as the page splits it — so opening the second
     * tab costs no second request, and a member-only piece never shows up on
     * the public shelf.
     */
    @Test
    fun `member-only articles live on their own tab, not the public one`() {
        show(
            writerWith(
                posts = listOf(
                    post("free", "A public piece"),
                    post("paid", "A members piece").copy(membersOnly = true),
                ),
            ),
        )

        compose.onNodeWithText("A public piece").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("A members piece").assertDoesNotExist()

        compose.onNodeWithTag(ProfileTags.tab("MEMBER_ONLY")).performScrollTo().performClick()
        compose.waitForIdle()

        compose.onNodeWithText("A members piece").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("A public piece").assertDoesNotExist()
    }

    /**
     * The tab is named by the writer's CATEGORY, and an admin can rename it
     * for that category with no deploy — so the label comes from the server
     * rather than a mapping compiled into this build.
     */
    @Test
    fun `the services tab wears the name the server gives it`() {
        show(writerWith(servicesLabel = "Books"))

        compose.onNodeWithText("Books").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Services").assertDoesNotExist()
    }

    @Test
    fun `the series shelf counts articles and marks a private one`() {
        show(
            writerWith(
                series = listOf(
                    SeriesSummaryDto("s1", "Rivers", 3, null, "public"),
                    SeriesSummaryDto("s2", "Drafts of mine", 1, null, "private"),
                ),
            ),
            isSelf = true,
        )

        compose.onNodeWithTag(ProfileTags.tab("SERIES")).performScrollTo().performClick()
        compose.waitForIdle()

        compose.onNodeWithText("Rivers").performScrollTo().assertIsDisplayed()
        // The playlist-style count sits on the thumbnail; singular for one.
        compose.onNodeWithText("3 articles").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("1 article").performScrollTo().assertIsDisplayed()
        // A private series is the writer's own shelf and is only ever sent to
        // them, so its card says so where a public one offers the way in.
        compose.onNodeWithText("Private · only you").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("View full series").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the about tab falls back to the bio when nothing is written`() {
        show(writerWith())

        compose.onNodeWithTag(ProfileTags.tab("ABOUT")).performScrollTo().performClick()
        compose.waitForIdle()

        // ariyan's bio, because `about` is empty — the page's own fallback.
        // BY TAG: the header carries the same words, and both are correct.
        compose.onNodeWithTag(ProfileTags.ABOUT).performScrollTo()
            .assertTextEquals("Writes about rivers.")
    }

    // ---- the membership card -------------------------------------------

    /**
     * A visitor sees it only when there is something to act on. A writer with
     * membership off and a visitor who is not a member have neither.
     */
    @Test
    fun `a writer with membership off shows a visitor no card`() {
        show(writerWith(price = null))

        compose.onNodeWithTag(ProfileTags.MEMBERSHIP).assertDoesNotExist()
    }

    @Test
    fun `a price is drawn to the cent, never rounded`() {
        show(writerWith(price = 499, checkoutAvailable = true))

        compose.onNodeWithText("Join $4.99/mo").performScrollTo().assertIsDisplayed()
    }

    /**
     * A price with nowhere to pay it says so.
     *
     * No payment provider configured means the Join button cannot work, so
     * the site disables it and prints the reason under it rather than taking
     * the tap and failing at a checkout that does not exist.
     */
    @Test
    fun `a writer with no checkout configured cannot be joined`() {
        show(writerWith(price = 499, checkoutAvailable = false))

        compose.onNodeWithText("Memberships open soon").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(ProfileTags.MEMBERSHIP_ACTION).assertIsNotEnabled()
    }

    /** The owner always has it: it is how they reach their own price. */
    @Test
    fun `a writer sees their own card even with membership off`() {
        show(writerWith(price = null), isSelf = true)

        compose.onNodeWithTag(ProfileTags.MEMBERSHIP).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Membership Off").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Set up").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a member is told they are one rather than sold what they have`() {
        show(writerWith(price = 499, viewerMembership = "active"))

        compose.onNodeWithText("Membership Active").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Manage").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Become a Member").assertDoesNotExist()
    }

    // ---- your own profile edits itself in place -------------------------

    /**
     * There is no "Edit profile" button on either layout. The founder's
     * direction, written into the web component: you tap the thing you want
     * to change. The app had a button that went to Settings — a control the
     * site does not have — and this is what replaced it.
     */
    @Test
    fun `your own profile has no Edit button and taps its own fields`() {
        show(writerWith(), isSelf = true)

        compose.onNodeWithText("Edit profile").assertDoesNotExist()

        compose.onNodeWithTag(ProfileTags.BIO).performScrollTo().performClick()
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileSheetTags.SHEET).assertIsDisplayed()
        compose.onNodeWithText("Bio").assertIsDisplayed()
    }

    @Test
    fun `someone else's profile is not tappable to edit`() {
        show(writerWith())

        compose.onNodeWithTag(ProfileTags.BIO).assertDoesNotExist()
        compose.onNodeWithTag(ProfileTags.LOCATION).assertDoesNotExist()
        compose.onNodeWithTag(ProfileTags.AVATAR).assertDoesNotExist()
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

    // ---- what both layouts say about a person -------------------------

    /**
     * A profile with no bio says so to a visitor.
     *
     * The app drew nothing at all, which reads as a rendering gap rather than
     * as "this person has not written one". Its owner gets the site's own
     * italic invitation instead, because only they can act on it.
     */
    @Test
    fun `an empty bio reads differently to its owner and to a visitor`() {
        show(writerWith().copy(bio = ""))
        compose.onNodeWithText("No bio yet.").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `an empty bio invites its owner to write one`() {
        show(writerWith().copy(bio = ""), isSelf = true)
        compose.onNodeWithText("Add a bio").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("No bio yet.").assertDoesNotExist()
    }

    /**
     * The presence line, in the PROFILE page's words.
     *
     * Not `formatLastSeen`'s: that one says "Online" and "Active 3h ago"
     * where this page says "Active now" and "Last seen 3h ago". Copying the
     * wrong one is a difference a reader sees on two screens of one product.
     */
    @Test
    fun `an account nobody has seen says so rather than inventing a time`() {
        show(writerWith())
        compose.onNodeWithTag(ProfileTags.ACTIVITY).performScrollTo()
            .assertTextEquals("Last seen a while ago")
    }

    @Test
    fun `someone here right now is Active now`() {
        show(writerWith().copy(lastSeenAt = java.time.Instant.now().toString()))
        compose.onNodeWithTag(ProfileTags.ACTIVITY).performScrollTo().assertTextEquals("Active now")
    }

    // ---- friendship ----------------------------------------------------

    /**
     * Four states, four labels — the site's own, capitals and all.
     *
     * "Requested" and "Accept request" were this app's own wording; the site
     * writes "Request Sent" and "Accept Request", and a request pointing AT
     * you carries a Decline under it, which the app had no way to answer.
     */
    @Test
    fun `a request pointing at you can be declined as well as accepted`() {
        val reader = ariyan.copy(isWriter = false, badge = null, friendStatus = "pending-received")
        val fake = Fake(profile = ProfileReadResult.Found(reader), friendNext = "none")
        compose.setContent { ProfileRoute("c", fake) }
        compose.waitForIdle()

        compose.onNodeWithText("Accept Request").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(ProfileTags.DECLINE).performScrollTo().performClick()
        compose.waitForIdle()

        assertEquals(listOf("u1" to false), fake.friendCalls)
        compose.onNodeWithText("Add Friend").performScrollTo().assertIsDisplayed()
    }

    /**
     * Unfriending asks first, and asks nobody else's permission for anything
     * else: cancelling your own request and declining someone else's are one
     * tap, because neither destroys a relationship that exists.
     */
    @Test
    fun `unfriending confirms before it removes`() {
        val reader = ariyan.copy(isWriter = false, badge = null, friendStatus = "friends")
        val fake = Fake(profile = ProfileReadResult.Found(reader), friendNext = "none")
        compose.setContent { ProfileRoute("c", fake) }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.FRIEND).performScrollTo().performClick()
        compose.waitForIdle()

        // Nothing has been sent yet — the sheet is the question, not a toast
        // after the fact.
        assertEquals(emptyList<Pair<String, Boolean>>(), fake.friendCalls)
        compose.onNodeWithTag(UnfriendTags.SHEET).assertIsDisplayed()
        compose.onNodeWithText("Unfriend আরিয়ান?").assertIsDisplayed()

        compose.onNodeWithTag(UnfriendTags.CONFIRM).performClick()
        compose.waitForIdle()

        assertEquals(listOf("u1" to false), fake.friendCalls)
    }

    // ---- the writer's own price ----------------------------------------

    /**
     * The owner's card opens their price sheet, in the app.
     *
     * It used to open Settings, which does not carry the membership price —
     * "that is the monetization surface, which the app does not have", says
     * the screen's own comment — so the one control that reaches a writer's
     * price led to a screen without it.
     */
    @Test
    fun `the owner's membership card sets a price without leaving the app`() {
        val profiles = FakeProfiles()
        compose.setContent {
            ProfileRoute(
                "c",
                Fake(profile = ProfileReadResult.Found(writerWith(price = null))),
                profiles = profiles,
                myCode = ariyan.code,
            )
        }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.MEMBERSHIP_ACTION).performScrollTo().performClick()
        compose.waitForIdle()
        compose.onNodeWithTag(MembershipSheetTags.SHEET).assertIsDisplayed()

        compose.onNodeWithTag(MembershipSheetTags.PRICE).performTextInput("4.99")
        compose.onNodeWithTag(MembershipSheetTags.SAVE).performScrollTo().performClick()
        compose.waitForIdle()

        assertEquals(listOf<Int?>(499), profiles.prices)
    }

    /** Switching membership off sends null, which is what clears it. */
    @Test
    fun `turning membership off sends no price at all`() {
        val profiles = FakeProfiles()
        compose.setContent {
            ProfileRoute(
                "c",
                Fake(profile = ProfileReadResult.Found(writerWith(price = 499))),
                profiles = profiles,
                myCode = ariyan.code,
            )
        }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.MEMBERSHIP_ACTION).performScrollTo().performClick()
        compose.waitForIdle()
        compose.onNodeWithTag(MembershipSheetTags.TOGGLE).performScrollTo().performClick()
        compose.onNodeWithTag(MembershipSheetTags.SAVE).performScrollTo().performClick()
        compose.waitForIdle()

        assertEquals(listOf<Int?>(null), profiles.prices)
    }

    /** A price under the server's own floor is refused before it is sent. */
    @Test
    fun `a price below a dollar is refused with the sentence that says why`() {
        val profiles = FakeProfiles()
        compose.setContent {
            ProfileRoute(
                "c",
                Fake(profile = ProfileReadResult.Found(writerWith(price = null))),
                profiles = profiles,
                myCode = ariyan.code,
            )
        }
        compose.waitForIdle()

        compose.onNodeWithTag(ProfileTags.MEMBERSHIP_ACTION).performScrollTo().performClick()
        compose.waitForIdle()
        compose.onNodeWithTag(MembershipSheetTags.PRICE).performTextInput("0.50")
        compose.onNodeWithTag(MembershipSheetTags.SAVE).performScrollTo().performClick()
        compose.waitForIdle()

        assertEquals(emptyList<Int?>(), profiles.prices)
        compose.onNodeWithText("Set a monthly price of at least $1, or switch membership off.")
            .assertIsDisplayed()
    }

    /**
     * A whole-dollar price loses its decimals, as `formatUsdCents` does.
     *
     * This screen printed "$100.00/mo" against a page that said "$100/mo"
     * until both went through `Money`, which is where the round-trip cases
     * now live (MoneyTest). What is asserted here is what this SCREEN shows.
     */
    @Test
    fun `a whole-dollar price is written the way the page writes it`() {
        show(writerWith(price = 10000, checkoutAvailable = true))

        compose.onNodeWithText("Join $100/mo").performScrollTo().assertIsDisplayed()
    }

    /** 1200 followers is "1.2K" on the site, and 1000 is "1K", not "1.0K". */
    @Test
    fun `a big follower count is compact, never localised`() {
        assertEquals("999", compactCount(999))
        assertEquals("1K", compactCount(1_000))
        assertEquals("1.2K", compactCount(1_200))
        assertEquals("1.5M", compactCount(1_500_000))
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
