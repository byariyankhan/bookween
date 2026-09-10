package com.bookween.app

import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotDisplayed
import androidx.activity.ComponentActivity
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.click
import androidx.compose.ui.geometry.Offset
import androidx.navigation.compose.ComposeNavigator
import androidx.navigation.testing.TestNavHostController
import com.bookween.core.model.FeedPageDto
import com.bookween.core.model.SearchResultsDto
import com.bookween.core.model.TaxonomyDto
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.model.TaxonomyHubDto
import com.bookween.core.network.ArticleResult
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.FeedCursor
import com.bookween.core.network.FeedResult
import com.bookween.core.network.FeedSource
import com.bookween.core.network.HubResult
import com.bookween.core.network.SearchResult
import com.bookween.core.network.TaxonomyResult
import com.bookween.core.network.WriterGate
import com.bookween.feature.account.AccountMenuTags
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import kotlin.test.assertEquals
import kotlin.test.assertNull

/**
 * The tabs.
 *
 * Search and Browse exist as destinations whether or not anything leads to
 * them, so these tests are the difference between a screen that is built and a
 * screen a reader can reach. Before this bar, both were reachable only by a
 * link from outside the app.
 */
@RunWith(RobolectricTestRunner::class)
class BottomBarTest {

    // The Android rule rather than the bare one, for the activity behind it:
    // the account menu closes on BACK, and a back press needs a dispatcher to
    // press against.
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private class Stub : DiscoverySource, ArticleSource, FeedSource {
        override suspend fun hub(kind: String, slug: String, page: Int) =
            HubResult.Found(TaxonomyHubDto(kind, slug, slug, emptyList(), null, null, emptyList(), 0, 1, 1))
        override suspend fun article(slugOrId: String) = ArticleResult.NotFound
        override suspend fun search(query: String) = SearchResult.Found(SearchResultsDto(emptyList(), emptyList()))
        override suspend fun taxonomy() = TaxonomyResult.Found(
            TaxonomyDto(listOf(TaxonomyEntryDto("bhugol", "ভূগোল")), listOf(TaxonomyEntryDto("nod-nodi", "নদ-নদী"))),
        )
        override suspend fun page(cursor: FeedCursor) = FeedResult.Page(FeedPageDto(emptyList(), hasMore = false))
    }

    private var session = signedOutSession()
    private var profiles = FakeProfiles()
    private var writer = FakeWrite()
    private val verification = FakeVerification()
    private val people = FakePeople()
    private lateinit var nav: TestNavHostController

    private fun launch() {
        val stub = Stub()
        compose.setContent {
            nav = TestNavHostController(LocalContext.current).apply {
                navigatorProvider.addNavigator(ComposeNavigator())
            }
            BookweenApp(
                feed = stub, articles = stub, discovery = stub, people = people,
                session = session, profiles = profiles,
                write = writer, verification = verification,
                messages = FakeMessages(), identities = FakeIdentities(),
                engagement = FakeEngagement(), notifications = FakeNotifications(), account = FakeAccount(), navController = nav,
            )
        }
        compose.waitForIdle()
    }

    private fun route() = compose.runOnIdle { nav.currentBackStackEntry?.destination?.route }

    private fun tap(tag: String) {
        compose.onNodeWithTag(tag).performClick()
        compose.waitForIdle()
    }

    /**
     * All five, by name and in order. The bar IS
     * `components/navigation/mobile-bottom-nav.tsx`: a tab missing, renamed,
     * reordered or added is a different product rather than an adaptation of
     * this one, and that is the kind of drift nothing else here would catch.
     */
    @Test
    fun `the tabs are the site's five, in the site's order`() {
        assertEquals(
            listOf("Home", "Search", "Write", "Messages", "Following"),
            Tab.entries.map { it.label },
        )
        assertEquals(
            listOf("feed", "search", "write", "messages", "following"),
            Tab.entries.map { it.route },
        )
    }

    /**
     * Signed in, every tab goes to its own screen.
     *
     * Three of the five have only a placeholder behind them so far, but the
     * DESTINATION is real — which is the thing this asserts.
     */
    @Test
    fun `signed in, every tab reaches its own screen`() {
        session = signedInSession()
        launch()

        // Write is the exception, and it is the site's exception too: its tab
        // is the only non-link on the bar. It asks the server first and then
        // decides, so it has no screen of its own to land on. See below.
        for (tab in Tab.entries.filterNot { it.isWrite }) {
            tap(tab.tag)
            assertEquals(tab.route, route(), "${tab.label} went somewhere else")
        }
    }

    /**
     * Write asks, and a refusal happens where the reader already is.
     *
     * `use-write-gate.ts` opens the sheet in place — `setIsVerifyOpen(true)` —
     * and the reader stays on the page they were on. A tab that navigated
     * somewhere and THEN said no would lose them their place.
     */
    @Test
    fun `Write refused opens the sheet without leaving the screen`() {
        session = signedInSession()
        launch()

        tap(Tab.SEARCH.tag)
        assertEquals(Destinations.SEARCH, route())

        tap(Tab.WRITE.tag)
        compose.onNodeWithTag("write:sheet").assertIsDisplayed()
        assertEquals(Destinations.SEARCH, route(), "Write moved the reader")
    }

    /** A verified writer gets a blank editor at an id nobody has used. */
    @Test
    fun `Write allowed opens a new draft`() {
        session = signedInSession()
        writer = FakeWrite(WriterGate.Allowed("science", "Science"))
        launch()

        tap(Tab.WRITE.tag)
        assertEquals(Destinations.WRITE_EDITOR, route())
    }

    /** An applicant still waiting is not invited to apply again. */
    @Test
    fun `Write pending opens the waiting room`() {
        session = signedInSession()
        writer = FakeWrite(WriterGate.Pending("Science", "2026-09-01T09:00:00Z"))
        launch()

        tap(Tab.WRITE.tag)
        assertEquals(Destinations.VERIFY_AUTHOR_PENDING, route())
    }

    /**
     * Signed out, the four that need an account send the reader to log in —
     * which is what the site does with /write, /messages and /following, and
     * what makes them worth having on the bar before their screens exist.
     * Home and Search are the two a signed-out reader may use, and they stay.
     */
    @Test
    fun `signed out, the tabs that need an account go to log in`() {
        launch()

        for (tab in listOf(Tab.WRITE, Tab.MESSAGES, Tab.FOLLOWING)) {
            tap(tab.tag)
            assertEquals(Destinations.LOG_IN, route(), "${tab.label} did not ask for an account")
            compose.runOnIdle { nav.navigate(Destinations.FEED) { popUpTo(0) } }
            compose.waitForIdle()
        }

        tap(Tab.SEARCH.tag)
        assertEquals(Destinations.SEARCH, route(), "search must not need an account")
        tap(Tab.HOME.tag)
        assertEquals(Destinations.FEED, route())
    }

    /**
     * Without `popUpTo(start)`, every tab visited stays on the stack and the
     * back gesture walks the reader back through their whole tour instead of
     * leaving the app.
     */
    @Test
    fun `back from any tab goes to the feed, not through every tab visited`() {
        session = signedInSession()
        launch()
        tap(Tab.SEARCH.tag)
        tap(Tab.FOLLOWING.tag)
        tap(Tab.MESSAGES.tag)

        assertEquals(true, compose.runOnIdle { nav.popBackStack() })
        assertEquals(Destinations.FEED, route())
        assertNull(compose.runOnIdle { nav.previousBackStackEntry }, "a tab was left on the stack")
    }

    /**
     * The behaviour, not the flag that produces it.
     *
     * `popUpTo(start)` is not inclusive, so the feed survives the pop and the
     * navigate could push a SECOND feed on top of it — after which back no
     * longer leaves the app, it returns to the feed once per tap. It does not,
     * and this asserts that outcome without naming a mechanism: removing
     * `launchSingleTop`, the flag usually credited for it, changes nothing
     * here. Something else in the combination is doing the work, so the test
     * pins the behaviour and lets the flags be whatever they need to be.
     */
    @Test
    fun `re-selecting the tab you are already on does not stack a second copy`() {
        launch()
        tap(Tab.HOME.tag)
        tap(Tab.HOME.tag)
        tap(Tab.HOME.tag)

        assertEquals(Destinations.FEED, route())
        assertNull(compose.runOnIdle { nav.previousBackStackEntry }, "tapping Home stacked another feed")

        tap(Tab.SEARCH.tag)
        tap(Tab.SEARCH.tag)

        compose.runOnIdle { nav.popBackStack() }
        assertEquals(Destinations.FEED, route())
        assertNull(compose.runOnIdle { nav.previousBackStackEntry })
    }

    @Test
    fun `both bars are on every tab`() {
        session = signedInSession()
        launch()

        for (tab in Tab.entries) {
            tap(tab.tag)
            compose.onNodeWithTag(BOTTOM_BAR_TAG).assertIsDisplayed()
            compose.onNodeWithTag(TOP_BAR_TAG).assertIsDisplayed()
        }
    }

    /** The header's two controls, which the site's mobile header also has. */
    @Test
    fun `the header reaches notifications and the account menu`() {
        session = signedInSession()
        launch()

        compose.onNodeWithTag(BELL_TAG).performClick()
        compose.waitForIdle()
        assertEquals(Destinations.NOTIFICATIONS, route())

        compose.runOnIdle { nav.popBackStack() }
        // The avatar opens the MENU, as it does on the site. Going straight
        // to the profile is one of its twelve rows, not the whole control —
        // and while the avatar did that, eight of the rows had no way in at
        // all.
        compose.onNodeWithTag(AVATAR_TAG).performClick()
        compose.waitForIdle()
        assertEquals(Destinations.FEED, route())
        compose.onNodeWithTag(AccountMenuTags.PANEL).assertIsDisplayed()

        compose.onNodeWithTag(AccountMenuTags.IDENTITY).performClick()
        compose.waitForIdle()
        assertEquals(Destinations.PROFILE, route())
        compose.onNodeWithTag(AccountMenuTags.PANEL).assertDoesNotExist()
    }

    /**
     * Every row the site's menu has, and the three sections it splits them
     * into. A reader does not get Writer Tools — a reader has no drafts and
     * no earnings, and the rows would lead to a page that could only say so.
     */
    @Test
    fun `the account menu carries the site's own twelve rows`() {
        session = signedInSession()
        launch()

        compose.onNodeWithTag(AVATAR_TAG).performClick()
        compose.waitForIdle()

        for (row in listOf(
            "Saved Articles", "Friends", "My Memberships",
            "Settings",
            "Help & Support", "Request a Feature", "Report a Problem", "About Bookween",
            "Log out",
        )) {
            compose.onNodeWithText(row).performScrollTo().assertIsDisplayed()
        }
        compose.onNodeWithText("View your profile").assertIsDisplayed()
        // A reader has no Writer Tools, and none of its three rows.
        compose.onNodeWithTag(AccountMenuTags.WRITER_TOOLS).assertDoesNotExist()
        compose.onNodeWithText("My Drafts").assertDoesNotExist()
        compose.onNodeWithText("My Series").assertDoesNotExist()
        compose.onNodeWithText("Earnings").assertDoesNotExist()
    }

    /**
     * Every row opens a SCREEN, not a browser.
     *
     * This is the founder's report of 2026-09-09: eight of the twelve rows
     * handed the tap to Chrome, because /bookmarks, /memberships, /series,
     * /monetization and the four support pages are server components and the
     * app had no endpoint to build a screen from. Leaving the app is not "the
     * same as the mobile web" — it is leaving. An `openUrl` here would fire an
     * intent and leave `route()` on the feed, so this fails on exactly that.
     */
    @Test
    fun `every row in the account menu opens a screen in the app`() {
        session = signedInSession()
        profiles = FakeProfiles(verifiedCategory = "author")
        launch()

        for ((row, destination) in listOf(
            "Saved Articles" to Destinations.BOOKMARKS,
            "Friends" to Destinations.FRIENDS,
            "My Memberships" to Destinations.MEMBERSHIPS,
            "My Drafts" to Destinations.DRAFTS,
            "My Series" to Destinations.SERIES,
            "Earnings" to Destinations.EARNINGS,
            "Settings" to Destinations.SETTINGS,
            "Help & Support" to Destinations.HELP,
            "Request a Feature" to Destinations.REQUEST_FEATURE,
            "Report a Problem" to Destinations.REPORT_PROBLEM,
            "About Bookween" to Destinations.ABOUT,
        )) {
            compose.onNodeWithTag(AVATAR_TAG).performClick()
            compose.waitForIdle()
            compose.onNodeWithText(row).performScrollTo().performClick()
            compose.waitForIdle()

            assertEquals(destination, route(), "the $row row")
            compose.runOnIdle { nav.popBackStack() }
            compose.waitForIdle()
        }
    }

    /** A verification is what opens the writer's half of the menu. */
    @Test
    fun `a writer gets the three tools a reader does not`() {
        session = signedInSession()
        profiles = FakeProfiles(verifiedCategory = "author")
        launch()

        compose.onNodeWithTag(AVATAR_TAG).performClick()
        compose.waitForIdle()

        compose.onNodeWithTag(AccountMenuTags.WRITER_TOOLS).performScrollTo().assertIsDisplayed()
        for (row in listOf("My Drafts", "My Series", "Earnings")) {
            compose.onNodeWithText(row).performScrollTo().assertIsDisplayed()
        }
    }

    /** Back closes it, exactly as Escape does on the site. */
    @Test
    fun `the account menu closes on back, and on the scrim`() {
        session = signedInSession()
        launch()

        compose.onNodeWithTag(AVATAR_TAG).performClick()
        compose.waitForIdle()
        compose.runOnIdle { compose.activity.onBackPressedDispatcher.onBackPressed() }
        compose.waitForIdle()
        compose.onNodeWithTag(AccountMenuTags.PANEL).assertDoesNotExist()
        // And the reader is still where they were, rather than a step back.
        assertEquals(Destinations.FEED, route())

        compose.onNodeWithTag(AVATAR_TAG).performClick()
        compose.waitForIdle()
        // The dim, which is deliberately not a control a screen reader is
        // offered — the panel has a real Close button — so this taps where
        // it is rather than by tag: the strip above the panel's top edge.
        compose.onRoot().performTouchInput { click(Offset(width / 2f, 8f)) }
        compose.waitForIdle()
        compose.onNodeWithTag(AccountMenuTags.PANEL).assertDoesNotExist()
    }

    /** A hub is what a link leads to, not a tab — it gets the whole display. */
    @Test
    fun `neither bar is drawn once a reader is inside a hub`() {
        launch()
        compose.runOnIdle { nav.navigate("hub/category/bhugol") }
        compose.waitForIdle()

        assertEquals(Destinations.CATEGORY, route())
        compose.onNodeWithTag(BOTTOM_BAR_TAG).assertDoesNotExist()
        compose.onNodeWithTag(TOP_BAR_TAG).assertDoesNotExist()
    }
}
