package com.bookween.app

import android.content.Intent
import android.content.pm.PackageManager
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
import com.bookween.core.network.AccountReadResult
import com.bookween.core.network.ArticleResult
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.FeedCursor
import com.bookween.core.network.FeedResult
import com.bookween.core.network.FeedSource
import com.bookween.core.network.HubResult
import com.bookween.core.network.PolicyDto
import com.bookween.core.network.SearchResult
import com.bookween.core.network.TaxonomyResult
import com.bookween.feature.discover.DiscoverTags
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.io.File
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

    /** Records which policy a legal route went and asked the server for. */
    private class AskedPolicies : FakeAccount() {
        val keys = mutableListOf<String>()
        override suspend fun policy(key: String): AccountReadResult<PolicyDto> {
            keys += key
            return super.policy(key)
        }
    }

    private val asked = Asked()
    private val policies = AskedPolicies()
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
                messages = FakeMessages(), identities = FakeIdentities(),
                engagement = FakeEngagement(), notifications = FakeNotifications(), account = policies, navController = nav,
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
     * The eight pages under `/policies` share one route, and the four standalone
     * legal pages have one each — because a deep link can only fill an
     * argument the URL carries, and `/terms` carries none. What must hold
     * either way is that the screen asks the server for the document the
     * reader tapped, which is the mistake the hubs already made once.
     */
    @Test
    fun `a policy link opens that policy, by the slug the URL carries`() {
        open("https://bookween.com/policies/community-guidelines")

        assertEquals(Destinations.POLICY, route())
        assertEquals(listOf("community-guidelines"), policies.keys)
    }

    @Test
    fun `a standalone legal page asks for its own key, not for the first one`() {
        open("https://bookween.com/data-controls")

        assertEquals(Destinations.DATA_CONTROLS, route())
        assertEquals(listOf("data-controls"), policies.keys)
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

    /**
     * A deep link in the graph that the manifest does not claim is dead: the
     * system hands the intent to a browser and the route is never reached.
     * Nothing in a build catches that — the graph compiles, the test that
     * calls `handleDeepLink` directly still passes, and only a phone shows it.
     *
     * So the patterns are read from the graph's own source rather than
     * re-typed here: add a `navDeepLink` and forget the filter, and this
     * fails on the next run.
     */
    @Test
    fun `every deep link the graph declares is one the manifest claims`() {
        val patterns = Regex("""uriPattern = "([^"]+)"""")
            .findAll(File("src/main/kotlin/com/bookween/app/BookweenApp.kt").readText())
            .map { it.groupValues[1] }
            .toList()
        // The graph really was read. An empty list would pass every assertion
        // below while proving nothing.
        assertTrue(patterns.size >= 12, "read only ${patterns.size} deep links from the graph")

        val packages = RuntimeEnvironment.getApplication().packageManager
        for (url in patterns.flatMap(::urlsFor)) {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                .addCategory(Intent.CATEGORY_BROWSABLE)
            val matches = packages.queryIntentActivities(intent, PackageManager.MATCH_DEFAULT_ONLY)
            assertTrue(matches.isNotEmpty(), "AndroidManifest.xml claims no filter for $url")
        }
    }

    /**
     * The concrete URLs a pattern stands for: `\$SITE` is the site, an
     * argument is any value, the hubs' `\$sitePath` is both of the two paths
     * that loop builds a route for, and the legal pages' `\$standalone` is
     * each of the four its loop builds.
     *
     * Both lists have to match the loop in the graph. That is a real cost of
     * writing those routes as loops, and it is smaller than the four and two
     * copies of a `composable` block the alternative is — but if a fifth
     * standalone policy page is ever added, it is added here too or this test
     * stops covering it.
     */
    private fun urlsFor(pattern: String): List<String> {
        val filled = pattern.replace("${'$'}SITE", "https://bookween.com")
        val paths = when {
            filled.contains("${'$'}sitePath") ->
                listOf("category", "topic").map { filled.replace("${'$'}sitePath", it) }
            filled.contains("${'$'}standalone") ->
                listOf("terms", "privacy", "data-controls", "security")
                    .map { filled.replace("${'$'}standalone", it) }
            else -> listOf(filled)
        }
        return paths.map { Regex("""\{[^}]+\}""").replace(it, "x") }
    }
}
