package com.bookween.app

import androidx.activity.ComponentActivity
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import com.bookween.feature.feed.FeedTags
import androidx.navigation.compose.ComposeNavigator
import androidx.navigation.testing.TestNavHostController
import com.bookween.core.model.FeedPageDto
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.model.SearchResultsDto
import com.bookween.core.model.TaxonomyDto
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
import kotlin.test.assertEquals
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * The bottom bar getting out of the way.
 *
 * `mobile-bottom-nav.tsx` hides the bar on a scroll down and brings it back on
 * a scroll up, and the app did not — the founder's report of 2026-09-10, with
 * a screenshot of the bar sitting there mid-article.
 *
 * These are the site's own numbers, asserted as numbers: 28 units before it
 * moves, a direction change forgetting what came before, 350ms between
 * toggles, and the top of a list always showing it. A bar that hid on some
 * other trigger would feel like a different product, and "it hides now" is not
 * the same claim as "it hides when the site's would".
 */
class ChromeVisibilityTest {

    /** A pinned clock, so a cooldown is a fact rather than a race. */
    private var now = 1_000L
    private val visibility = ChromeVisibility(thresholdPx = 28f, clock = { now })

    /** Compose's sign convention: NEGATIVE y is the reader going down a page. */
    private fun scrollDown(px: Float) = visibility.onScroll(-px)
    private fun scrollUp(px: Float) = visibility.onScroll(px)

    @Test
    fun `a short drag does not move the bar`() {
        scrollDown(27f)

        assertFalse(visibility.hidden, "the bar moved before the site's threshold")
    }

    @Test
    fun `scrolling down past the threshold hides it`() {
        scrollDown(28f)

        assertTrue(visibility.hidden)
    }

    @Test
    fun `scrolling back up brings it straight back`() {
        scrollDown(40f)
        now += 350
        scrollUp(28f)

        assertFalse(visibility.hidden)
    }

    @Test
    fun `a direction change forgets what came before it`() {
        // 20 down then 20 up is 40 units of movement and no decision: the
        // reader is holding still, not scrolling. Summing them would flap the
        // bar under a resting thumb.
        scrollDown(20f)
        scrollUp(20f)

        assertFalse(visibility.hidden)
    }

    @Test
    fun `the first hide is not held back by a cooldown that never happened`() {
        // The clock counts from something — process start under a test, boot
        // on a phone — and a cooldown measured from zero would swallow the
        // very first hide whenever that something is recent. It did: the bar
        // did not move at all until this was found by scrolling a real list.
        val fresh = ChromeVisibility(thresholdPx = 28f, clock = { 100L })

        fresh.onScroll(-40f)

        assertTrue(fresh.hidden)
    }

    @Test
    fun `a toggle inside the cooldown is refused`() {
        scrollDown(30f)
        assertTrue(visibility.hidden)

        // A flick that wobbles: 349ms later, the bar stays where it is.
        now += 349
        scrollUp(30f)
        assertTrue(visibility.hidden, "the bar toggled twice inside 350ms")

        now += 1
        scrollUp(30f)
        assertFalse(visibility.hidden)
    }

    @Test
    fun `the top of a list always shows it`() {
        scrollDown(40f)
        assertTrue(visibility.hidden)

        // Nothing left to consume upward is a list at its top, which is the
        // site's `scrollY <= 8`. It shows the bar with no threshold and no
        // cooldown, because a reader at the top of the feed can always see it.
        visibility.nestedScroll.onPostScroll(
            consumed = Offset.Zero,
            available = Offset(0f, 120f),
            source = NestedScrollSource.UserInput,
        )

        assertFalse(visibility.hidden)
    }

    @Test
    fun `a scroll the list actually consumed is what counts`() {
        // `consumed`, not `available`: on a list with room to move, available
        // is zero and only the consumed delta says which way the reader went.
        visibility.nestedScroll.onPostScroll(
            consumed = Offset(0f, -40f),
            available = Offset.Zero,
            source = NestedScrollSource.UserInput,
        )

        assertTrue(visibility.hidden)
    }

    @Test
    fun `switching tabs shows it again`() {
        scrollDown(40f)
        assertTrue(visibility.hidden)

        visibility.show()

        assertFalse(visibility.hidden)
        // And the count is forgotten with it: the next screen's first 27px
        // must not finish a threshold the last screen started.
        scrollDown(27f)
        assertFalse(visibility.hidden)
    }
}

/**
 * And the same thing through a real gesture, in the real app.
 *
 * The state machine above can be right while nothing is wired to it. This
 * scrolls the feed the way a thumb does and looks at where the bar actually
 * is: `ChromeVisibility` reaching the NavHost, the connection catching a
 * LazyColumn's deltas, and the bar translating rather than being removed from
 * the layout are three separate things, and each has its own way of being
 * forgotten.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w360dp-h800dp")
class ChromeScrollTest {

    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    /** Enough cards that the feed has somewhere to go. */
    private class LongFeed : DiscoverySource, ArticleSource, FeedSource {
        override suspend fun hub(kind: String, slug: String, page: Int) =
            HubResult.Found(TaxonomyHubDto(kind, slug, slug, emptyList(), null, null, emptyList(), 0, 1, 1))
        override suspend fun article(slugOrId: String) = ArticleResult.NotFound
        override suspend fun search(query: String) = SearchResult.Found(SearchResultsDto(emptyList(), emptyList()))
        override suspend fun taxonomy() = TaxonomyResult.Found(TaxonomyDto(emptyList(), emptyList()))
        override suspend fun page(cursor: FeedCursor) = FeedResult.Page(
            FeedPageDto(
                posts = (1..20).map { index ->
                    PostPreviewDto(
                        id = "p$index", slug = "post-$index", title = "নদীর কথা $index",
                        excerpt = "A river runs through it.", topic = "নদ-নদী", thumbnailUrl = null,
                        authorName = "আরিয়ান খান", authorImage = null, authorBadgeSlug = null,
                        readMinutes = 4, publishedAt = null, publishedShort = "4 Sept 2026",
                        views = 10, likes = 2, comments = 1, membersOnly = false,
                    )
                },
                hasMore = false,
            ),
        )
    }

    /**
     * A drag, not `swipeUp()`.
     *
     * The convenience gesture sends its moves too far apart for a list to
     * treat them as a drag under Robolectric — the rows do not move at all,
     * and a test written on it passes for the wrong reason forever.
     */
    private fun SemanticsNodeInteraction.drag(dy: Float) = performTouchInput {
        down(center)
        moveTo(center + Offset(0f, dy / 5f))
        moveTo(center + Offset(0f, dy / 2f))
        moveTo(center + Offset(0f, dy))
        up()
    }

    private fun launch() {
        val feed = LongFeed()
        compose.setContent {
            BookweenApp(
                feed = feed, articles = feed, discovery = feed, people = FakePeople(),
                session = signedOutSession(), profiles = FakeProfiles(),
                write = FakeWrite(), verification = FakeVerification(),
                messages = FakeMessages(), identities = FakeIdentities(),
                engagement = FakeEngagement(), notifications = FakeNotifications(),
                account = FakeAccount(),
                navController = TestNavHostController(compose.activity).apply {
                    navigatorProvider.addNavigator(ComposeNavigator())
                },
            )
        }
        compose.waitForIdle()
    }

    @Test
    fun `the bar leaves on the way down and comes back on the way up`() {
        launch()
        compose.onNodeWithTag(BOTTOM_BAR_TAG).assertIsDisplayed()

        compose.onRoot().drag(-300f)
        compose.waitForIdle()

        compose.onNodeWithTag(BOTTOM_BAR_TAG).assertIsNotDisplayed()

        compose.onRoot().drag(300f)
        compose.waitForIdle()

        compose.onNodeWithTag(BOTTOM_BAR_TAG).assertIsDisplayed()
    }

    /**
     * The feed runs UNDER the bar, all the way to the bottom of the window.
     *
     * This is what makes hiding the bar worth anything. While the bar was the
     * Scaffold's `bottomBar` it reserved its own height, so sliding it away
     * uncovered 94dp of empty canvas rather than more of the article — which
     * is what the founder photographed. The site's bar is `fixed` and its
     * pages run underneath it; so does this.
     */
    @Test
    fun `the tab's list runs the full height, so a hidden bar uncovers reading`() {
        launch()

        val list = compose.onNodeWithTag(FeedTags.LIST).fetchSemanticsNode().boundsInRoot
        val window = compose.onRoot().fetchSemanticsNode().boundsInRoot

        assertEquals(
            window.bottom,
            list.bottom,
            "the feed stops short of the window, so hiding the bar leaves a gap",
        )
    }
}
