package com.bookween.feature.account

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.AccountReadResult
import com.bookween.core.network.BookmarkFolderDto
import com.bookween.core.network.EarningsDto
import com.bookween.core.network.LedgerEntryDto
import com.bookween.core.network.MembershipDto
import com.bookween.core.network.MembershipsDto
import com.bookween.core.network.SavedPostDto
import com.bookween.core.network.SaveResult
import com.bookween.core.network.SeriesLibraryItemDto
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals

/**
 * The screens behind the account menu.
 *
 * Every one of them opened a browser until 2026-09-10, so these tests are the
 * difference between a row that leads somewhere and a row that leaves.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w360dp-h800dp")
class AccountMenuScreensTest {

    @get:Rule val compose = createComposeRule()

    private fun post(id: String, title: String) = PostPreviewDto(
        id = id, slug = id, title = title, excerpt = null, topic = null, thumbnailUrl = null,
        authorName = "আরিয়ান খান", authorImage = null, authorBadgeSlug = null, readMinutes = 4,
        publishedAt = "2026-08-26T09:00:00.000Z", publishedShort = "26 Aug 2026",
        views = 0, likes = 0, comments = 0, membersOnly = false,
    )

    // ---- saved articles ---------------------------------------------------

    @Test
    fun `an empty bookmark list says so in the site's own words`() {
        compose.setContent { SavedArticlesScreen(posts = emptyList(), folders = emptyList()) }

        compose.onNodeWithTag(SavedArticlesTags.EMPTY).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("No saved articles yet").assertIsDisplayed()
        compose.onNodeWithText("Start bookmarking articles you want to read later.")
            .assertIsDisplayed()
    }

    @Test
    fun `saved articles are counted, singular and plural`() {
        compose.setContent {
            SavedArticlesScreen(
                posts = listOf(SavedPostDto(post("a", "One river"), emptyList())),
                folders = listOf(BookmarkFolderDto("all", "All", isSystem = true)),
            )
        }

        compose.onNodeWithText("1 saved article").assertIsDisplayed()
    }

    /**
     * The folder pills FILTER. They were a hardcoded empty list on the site
     * once, which made them filter over nothing — the endpoint sends the real
     * membership per card so that cannot happen here.
     */
    @Test
    fun `a folder shows only what is filed in it`() {
        compose.setContent {
            SavedArticlesScreen(
                posts = listOf(
                    SavedPostDto(post("a", "In the folder"), listOf("f1")),
                    SavedPostDto(post("b", "Not in it"), emptyList()),
                ),
                folders = listOf(
                    BookmarkFolderDto("all", "All", isSystem = true),
                    BookmarkFolderDto("f1", "Rivers", isSystem = false),
                ),
            )
        }

        // Asserted WITHOUT performScrollTo, and the pill tapped before any
        // scrolling: scrolling the list to reach the last card pushes the
        // folder row up behind the header, where the tap lands on the header
        // and the filter silently never changes.
        compose.onNodeWithText("In the folder").assertIsDisplayed()
        compose.onNodeWithText("Not in it").assertIsDisplayed()

        compose.onNodeWithTag(SavedArticlesTags.folder("f1")).performClick()
        compose.waitForIdle()

        compose.onNodeWithText("In the folder").assertIsDisplayed()
        compose.onNodeWithText("Not in it").assertDoesNotExist()
    }

    @Test
    fun `removing a bookmark asks the server for that article`() {
        val removed = mutableListOf<String>()
        compose.setContent {
            SavedArticlesScreen(
                posts = listOf(SavedPostDto(post("a", "One river"), emptyList())),
                folders = emptyList(),
                onRemove = { removed += it.id },
            )
        }

        compose.onNodeWithTag(com.bookween.feature.feed.FeedTags.REMOVE_BOOKMARK)
            .performScrollTo().performClick()

        assertEquals(listOf("a"), removed)
    }

    // ---- memberships ------------------------------------------------------

    @Test
    fun `no memberships says why rather than check back soon`() {
        compose.setContent { MembershipsScreen(MembershipsDto(0, 0, null, emptyList())) }

        compose.onNodeWithTag(MembershipsTags.EMPTY).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("You aren't supporting any writers yet").assertIsDisplayed()
        // An em dash, not a guessed date.
        compose.onNodeWithTag(MembershipsTags.RENEWAL).assertIsDisplayed()
        compose.onNodeWithText("—").assertIsDisplayed()
    }

    @Test
    fun `the three stats are the server's arithmetic, not the screen's`() {
        compose.setContent {
            MembershipsScreen(
                MembershipsDto(
                    activeCount = 2,
                    monthlyTotalUsdCents = 998,
                    nextRenewalAt = "2026-10-04T00:00:00.000Z",
                    memberships = listOf(
                        MembershipDto("m1", "Ariyan", null, "ariyankhan", "author", 499, "active", "Renews 4 Oct"),
                        MembershipDto("m2", "Nusrat", null, null, null, 499, "canceled", "Canceled"),
                    ),
                ),
            )
        }

        compose.onNodeWithTag(MembershipsTags.ACTIVE).assertIsDisplayed()
        compose.onNodeWithText("2").assertIsDisplayed()
        compose.onNodeWithText("$9.98/mo").assertIsDisplayed()
        compose.onNodeWithText("Renews 4 Oct").performScrollTo().assertIsDisplayed()
    }

    // ---- series -----------------------------------------------------------

    @Test
    fun `an empty shelf explains what a series is`() {
        compose.setContent { SeriesLibraryScreen(series = emptyList()) }

        compose.onNodeWithTag(SeriesLibraryTags.EMPTY).assertIsDisplayed()
        compose.onNodeWithText("No series yet").assertIsDisplayed()
    }

    @Test
    fun `a series counts its articles and says who can see it`() {
        compose.setContent {
            SeriesLibraryScreen(
                series = listOf(
                    SeriesLibraryItemDto("s1", "The Delta Letters", "About rivers.", 4, "public", "2026-09-01T00:00:00.000Z"),
                    SeriesLibraryItemDto("s2", "Notes", null, 1, "private", "2026-09-02T00:00:00.000Z"),
                ),
            )
        }

        compose.onNodeWithText("4 articles · Public").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("1 article · Private").performScrollTo().assertIsDisplayed()
    }

    // ---- earnings ---------------------------------------------------------

    private fun earnings(
        available: Int = 0,
        minimum: Int = 2000,
        publisher: Boolean = true,
        ledger: List<LedgerEntryDto> = emptyList(),
    ) = EarningsDto(
        isVerifiedPublisher = publisher, hasSeenIntro = true,
        availableUsdCents = available, pendingUsdCents = 500, paidOutUsdCents = 0,
        monthMembershipsUsdCents = 0, monthRewardsUsdCents = 0, monthAdjustmentsUsdCents = 0,
        minWithdrawalUsdCents = minimum, payoutWindowLabel = "", ledger = ledger,
    )

    /** Monetization is a verified publisher's screen, on the site and here. */
    /**
     * A whole dollar has no decimals, here as on the site.
     *
     * `formatUsdCents` trims ".00" — the app printed "$100.00/mo" on a
     * profile whose page said "$100/mo" until both went through one
     * definition.
     */
    @Test
    fun `a whole-dollar minimum reads as the site writes it`() {
        compose.setContent { EarningsScreen(earnings(available = 750, minimum = 2000)) }

        compose.onNodeWithText("Minimum payout: $20 available balance")
            .performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a reader is shown the way in rather than an empty dashboard`() {
        compose.setContent { EarningsScreen(earnings(publisher = false)) }

        compose.onNodeWithTag(EarningsTags.NOT_A_PUBLISHER).assertIsDisplayed()
        compose.onNodeWithTag(EarningsTags.AVAILABLE).assertDoesNotExist()
    }

    /** Disabled with the reason, rather than hidden. */
    @Test
    fun `a balance under the minimum cannot be withdrawn, and says how short`() {
        compose.setContent { EarningsScreen(earnings(available = 750, minimum = 2000)) }

        compose.onNodeWithText("$7.50").assertIsDisplayed()
        compose.onNodeWithTag(EarningsTags.WITHDRAW).performScrollTo().assertIsNotEnabled()
        compose.onNodeWithText("Available $7.50 of the $20 minimum.")
            .performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a ledger row names its kind rather than its column value`() {
        compose.setContent {
            EarningsScreen(
                earnings(
                    ledger = listOf(
                        LedgerEntryDto("e1", "membership_payment", 400, "Nusrat", "2026-09-01T00:00:00.000Z", true),
                        LedgerEntryDto("e2", "brand_new_kind", -100, "Something", "2026-09-02T00:00:00.000Z", false),
                    ),
                ),
            )
        }

        compose.onNodeWithText("Membership payment").performScrollTo().assertIsDisplayed()
        // A kind this build has not been taught is never printed raw.
        compose.onNodeWithText("Earnings entry").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("brand_new_kind").assertDoesNotExist()
    }

    // ---- support ----------------------------------------------------------

    @Test
    fun `help answers its questions one at a time`() {
        compose.setContent { HelpScreen() }

        compose.onNodeWithText("How do I write an article?").assertIsDisplayed()
        compose.onNodeWithText("How does monetization work?").assertIsDisplayed()
        compose.onNodeWithText("Email Support").performScrollTo().assertIsDisplayed()

        compose.onNodeWithTag(SupportTags.faq(1)).performScrollTo().performClick()
        compose.waitForIdle()
        compose.onNodeWithText(
            "Eligible verified publishers can apply for monetization. Once approved, your " +
                "earnings and withdrawal options will appear in Monetization.",
        ).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `about carries the founder's own words, not a summary`() {
        compose.setContent { AboutScreen() }

        compose.onNodeWithText("Joining is open. Publishing is earned.")
            .performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Depth over noise.").performScrollTo().assertIsDisplayed()
    }

    /** The success screen only ever shows once the server accepted the ticket. */
    @Test
    fun `a feature request is submitted, and only then confirmed`() {
        val sent = mutableListOf<String>()
        compose.setContent {
            FeedbackScreen(
                kind = FeedbackKind.FEATURE,
                onSubmit = { sent += it },
            )
        }

        compose.onNodeWithTag(SupportTags.FEEDBACK_SUBMIT).assertIsNotEnabled()
        compose.onNodeWithTag(SupportTags.FEEDBACK_FIELD).performTextInput("A dark mode toggle")
        compose.onNodeWithTag(SupportTags.FEEDBACK_SUBMIT).performScrollTo().performClick()

        assertEquals(listOf("A dark mode toggle"), sent)
        // Nothing confirmed yet: `done` is the server's answer, not the tap.
        compose.onNodeWithTag(SupportTags.FEEDBACK_DONE).assertDoesNotExist()
    }

    @Test
    fun `the report form says the words the report form says`() {
        compose.setContent { FeedbackScreen(kind = FeedbackKind.PROBLEM, done = true) }

        compose.onNodeWithText("Report submitted").assertIsDisplayed()
        compose.onNodeWithText(
            "Thanks — our team will look into it and usually replies within 3-5 business days.",
        ).assertIsDisplayed()
    }
}
