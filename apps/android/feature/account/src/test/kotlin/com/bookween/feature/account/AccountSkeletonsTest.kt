package com.bookween.feature.account

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import com.bookween.core.network.EarningsDto
import com.bookween.core.network.MembershipsDto
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * What the six account screens say while they are still asking.
 *
 * Every one of them used to answer the question before it had an answer:
 * "No friends yet", "Nothing yet.", "You aren't supporting any writers yet",
 * "No series yet", "You haven't blocked anyone", and — worst — a balance of
 * $0 for a verified publisher. Each is a claim about the account, shown for
 * as long as the request took, and the standing rule is that an honest wait
 * beats a plausible answer.
 *
 * The clock is driven by hand: the shimmer never lets Compose go idle.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w360dp-h800dp")
class AccountSkeletonsTest {

    @get:Rule val compose = createComposeRule()

    private fun render(content: @androidx.compose.runtime.Composable () -> Unit) {
        compose.mainClock.autoAdvance = false
        compose.setContent { content() }
        compose.mainClock.advanceTimeBy(16)
    }

    @Test
    fun `friends does not say you have none until it knows`() {
        render { FriendsScreen(friends = emptyList(), incoming = emptyList(), loading = true) }

        compose.onAllNodesWithTag(AccountTags.FRIENDS_EMPTY).assertCountEquals(0)
        compose.onAllNodesWithText("No friends yet. Readers you connect with appear here.")
            .assertCountEquals(0)
    }

    @Test
    fun `friends says it once the answer is in`() {
        render { FriendsScreen(friends = emptyList(), incoming = emptyList(), loading = false) }

        compose.onNodeWithTag(AccountTags.FRIENDS_EMPTY).assertIsDisplayed()
    }

    @Test
    fun `notifications does not say Nothing yet until it knows`() {
        render { NotificationsScreen(notifications = emptyList(), loading = true) }

        compose.onAllNodesWithTag(AccountTags.NOTIFICATIONS_EMPTY).assertCountEquals(0)
    }

    @Test
    fun `blocked users does not claim an empty list until it knows`() {
        render { BlockedUsersScreen(blocked = emptyList(), loading = true) }

        compose.onAllNodesWithTag(AccountTags.BLOCKED_EMPTY).assertCountEquals(0)
    }

    @Test
    fun `memberships shows neither the empty card nor invented figures`() {
        render { MembershipsScreen(data = MembershipsDto(0, 0, null, emptyList()), loading = true) }

        compose.onNodeWithTag(MembershipsTags.SKELETON).assertIsDisplayed()
        compose.onAllNodesWithTag(MembershipsTags.EMPTY).assertCountEquals(0)
        // ACTIVE 0 and MONTHLY TOTAL $0 are the invented ones: both are real
        // answers this screen does not have yet.
        compose.onAllNodesWithTag(MembershipsTags.ACTIVE).assertCountEquals(0)
        compose.onAllNodesWithText("$0/mo").assertCountEquals(0)
    }

    @Test
    fun `series does not say there are none until the shelf answers`() {
        render { SeriesLibraryScreen(series = emptyList(), loading = true) }

        compose.onNodeWithTag(SeriesLibraryTags.SKELETON).assertIsDisplayed()
        compose.onAllNodesWithTag(SeriesLibraryTags.EMPTY).assertCountEquals(0)
    }

    @Test
    fun `earnings shows no balance and no gate until the summary answers`() {
        render { EarningsScreen(data = seededEarnings, loading = true) }

        compose.onNodeWithTag(EarningsTags.SKELETON).assertIsDisplayed()
        // The seeded state claims a verified publisher holding nothing. Both
        // halves of that are guesses: neither the $0 nor the gate may show.
        compose.onAllNodesWithTag(EarningsTags.AVAILABLE).assertCountEquals(0)
        compose.onAllNodesWithTag(EarningsTags.NOT_A_PUBLISHER).assertCountEquals(0)
    }

    @Test
    fun `earnings shows the real balance once it has one`() {
        render { EarningsScreen(data = seededEarnings.copy(availableUsdCents = 12_345), loading = false) }

        compose.onNodeWithTag(EarningsTags.AVAILABLE).assertIsDisplayed()
        compose.onAllNodesWithTag(EarningsTags.SKELETON).assertCountEquals(0)
    }

    /** Exactly what `EarningsRoute` seeds the screen with before it asks. */
    private val seededEarnings = EarningsDto(
        isVerifiedPublisher = true, hasSeenIntro = true,
        availableUsdCents = 0, pendingUsdCents = 0, paidOutUsdCents = 0,
        monthMembershipsUsdCents = 0, monthRewardsUsdCents = 0,
        monthAdjustmentsUsdCents = 0, minWithdrawalUsdCents = 0,
        payoutWindowLabel = "", ledger = emptyList(),
    )
}
