package com.bookween.app

import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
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

    @get:Rule val compose = createComposeRule()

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

    private lateinit var nav: TestNavHostController

    private fun launch() {
        val stub = Stub()
        compose.setContent {
            nav = TestNavHostController(LocalContext.current).apply {
                navigatorProvider.addNavigator(ComposeNavigator())
            }
            BookweenApp(feed = stub, articles = stub, discovery = stub, navController = nav)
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

    @Test
    fun `every tab reaches its screen`() {
        launch()

        for (tab in Tab.entries) {
            tap(tab.tag)
            assertEquals(tab.route, route(), "${tab.label} went somewhere else")
        }
    }

    /**
     * Without `popUpTo(start)`, every tab visited stays on the stack and the
     * back gesture walks the reader back through their whole tour instead of
     * leaving the app.
     */
    @Test
    fun `back from any tab goes to the feed, not through every tab visited`() {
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
        launch()

        for (tab in Tab.entries) {
            tap(tab.tag)
            compose.onNodeWithTag(BOTTOM_BAR_TAG).assertIsDisplayed()
            compose.onNodeWithTag(TOP_BAR_TAG).assertIsDisplayed()
        }
    }

    /** The header's two controls, which the site's mobile header also has. */
    @Test
    fun `the header reaches notifications and the profile`() {
        launch()

        compose.onNodeWithTag(BELL_TAG).performClick()
        compose.waitForIdle()
        assertEquals(Destinations.NOTIFICATIONS, route())

        compose.runOnIdle { nav.popBackStack() }
        compose.onNodeWithTag(AVATAR_TAG).performClick()
        compose.waitForIdle()
        assertEquals(Destinations.PROFILE, route())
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
