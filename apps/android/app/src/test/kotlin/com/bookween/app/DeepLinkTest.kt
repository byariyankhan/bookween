package com.bookween.app

import android.content.Intent
import android.net.Uri
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.navigation.compose.ComposeNavigator
import androidx.navigation.testing.TestNavHostController
import com.bookween.core.model.FeedPageDto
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
import com.bookween.feature.discover.DiscoverTags
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Where a bookween.com link lands.
 *
 * These assert what the app ASKS THE SERVER FOR, not only which route it
 * stopped on. The distinction earned its place: a graph built as one
 * `hub/{kind}/{slug}` route with a deep link per site path stops on the right
 * route for both URLs and still fetches every topic as a category, because
 * neither URL carries a `{kind}` to fill. Only the request gives that away.
 */
@RunWith(RobolectricTestRunner::class)
class DeepLinkTest {

    @get:Rule val compose = createComposeRule()

    /** Records what each screen went and asked the server for. */
    private class Asked : DiscoverySource, ArticleSource, FeedSource {
        val hubs = mutableListOf<Pair<String, String>>()
        val articles = mutableListOf<String>()

        override suspend fun hub(kind: String, slug: String, page: Int): HubResult {
            hubs += kind to slug
            return HubResult.Found(TaxonomyHubDto(kind, slug, slug, emptyList(), null, null, emptyList(), 0, 1, 1))
        }

        override suspend fun article(slugOrId: String): ArticleResult {
            articles += slugOrId
            return ArticleResult.NotFound
        }

        override suspend fun search(query: String) = SearchResult.Found(SearchResultsDto(emptyList(), emptyList()))
        override suspend fun taxonomy() = TaxonomyResult.Found(TaxonomyDto(emptyList(), emptyList()))
        override suspend fun page(cursor: FeedCursor) = FeedResult.Page(FeedPageDto(emptyList(), hasMore = false))
    }

    private val asked = Asked()
    private val session = signedOutSession()
    private val profiles = FakeProfiles()
    private val write = FakeWrite()
    private val verification = FakeVerification()
    private val people = FakePeople()
    private lateinit var nav: TestNavHostController

    /** Composes the real graph. */
    private fun launch() {
        compose.setContent {
            nav = TestNavHostController(LocalContext.current).apply {
                navigatorProvider.addNavigator(ComposeNavigator())
            }
            BookweenApp(
                feed = asked, articles = asked, discovery = asked, people = people,
                session = session, profiles = profiles,
                write = write, verification = verification,
                messages = FakeMessages(), identities = FakeIdentities(), navController = nav,
            )
        }
        compose.waitForIdle()
    }

    /**
     * Opens [url] the way an intent from outside the app does.
     *
     * Through `handleDeepLink`, not `navigate(uri)`, and the difference is the
     * whole point of the back-stack test below. `navigate` PUSHES onto the
     * stack the app already has, so the feed stays underneath and backing out
     * of it works no matter what the route does. A real App Links intent
     * arrives cold: `handleDeepLink` clears the stack and rebuilds it from the
     * destination's parents, and this graph is flat, so the destination ends up
     * alone. That is the state the fallback exists for, and it is only reached
     * this way.
     */
    private fun open(url: String) {
        launch()
        val handled = compose.runOnIdle { nav.handleDeepLink(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
        compose.waitForIdle()
        assertTrue(handled, "no destination in the graph matches $url")
    }

    private fun route() = compose.runOnIdle { nav.currentBackStackEntry?.destination?.route }

    private fun slug() = compose.runOnIdle { nav.currentBackStackEntry?.arguments?.getString("slug") }

    @Test
    fun `the app opens on the feed`() {
        launch()

        assertEquals(Destinations.FEED, route())
    }

    @Test
    fun `a category link opens a category`() {
        open("https://bookween.com/category/bhugol")

        assertEquals(Destinations.CATEGORY, route())
        assertEquals("bhugol", slug())
        assertEquals(listOf("category" to "bhugol"), asked.hubs)
    }

    @Test
    fun `a topic link opens a TOPIC, not the category of the same name`() {
        open("https://bookween.com/topic/nod-nodi")

        assertEquals(Destinations.TOPIC, route())
        assertEquals("nod-nodi", slug())
        assertEquals(listOf("topic" to "nod-nodi"), asked.hubs)
    }

    @Test
    fun `the canonical article URL opens the reader on that article`() {
        open("https://bookween.com/article/nodir-kotha")

        assertEquals(Destinations.ARTICLE, route())
        assertEquals(listOf("nodir-kotha"), asked.articles)
    }

    @Test
    fun `the short share URL opens the same reader`() {
        open("https://bookween.com/p/abc123")

        assertEquals(Destinations.ARTICLE, route())
        assertEquals(listOf("abc123"), asked.articles)
    }

    /**
     * A deep link IS the whole back stack. Back out of it and `popBackStack()`
     * has nothing to pop and returns false — without the fallback the app sits
     * there on a screen it cannot leave.
     */
    @Test
    fun `backing out of a deep link lands on the feed rather than nowhere`() {
        open("https://bookween.com/topic/nod-nodi")

        // The premise, asserted rather than assumed: there is nothing under
        // this screen. If a future graph change puts the feed back underneath,
        // this test would still pass while testing nothing, so it says so.
        assertNull(compose.runOnIdle { nav.previousBackStackEntry }, "the deep link was not opened cold")

        compose.onNodeWithTag(DiscoverTags.BACK).performClick()
        compose.waitForIdle()

        assertEquals(Destinations.FEED, route())
    }
}
