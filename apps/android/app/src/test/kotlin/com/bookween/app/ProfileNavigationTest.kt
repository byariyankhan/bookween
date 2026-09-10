package com.bookween.app

import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.navigation.compose.ComposeNavigator
import androidx.navigation.testing.TestNavHostController
import com.bookween.core.model.FeedPageDto
import com.bookween.core.model.SearchResultsDto
import com.bookween.core.model.TaxonomyDto
import com.bookween.core.network.ArticleResult
import com.bookween.core.network.ArticleSource
import com.bookween.core.network.DiscoverySource
import com.bookween.core.network.HubResult
import com.bookween.core.network.SearchResult
import com.bookween.core.network.TaxonomyResult
import com.bookween.core.network.FeedCursor
import com.bookween.core.network.FeedResult
import com.bookween.core.network.FeedSource
import com.bookween.core.network.ProfileReadResult
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import kotlin.test.assertEquals

/**
 * Opening a profile, from the code a byline actually carries.
 *
 * A profile lives at `/id/{code}` and the code is whatever the writer's name
 * made it — which on this site is usually BENGALI. The route has to survive
 * being built, navigated to and read back, and the fetch has to ask the server
 * for the same string the byline held. Anything lost in that round trip is a
 * "Profile not found" for a profile that exists.
 */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w360dp-h800dp")
class ProfileNavigationTest {

    @get:Rule val compose = createComposeRule()

    /** Records what the app went and asked the server for. */
    private class AskedFor : FakePeople() {
        val codes = mutableListOf<String>()
        override suspend fun profile(code: String): ProfileReadResult {
            codes += code
            return ProfileReadResult.NotFound
        }
    }

    /** Nothing else this test touches answers anything. */
    private class Quiet : FeedSource, ArticleSource, DiscoverySource {
        override suspend fun page(cursor: FeedCursor) = FeedResult.Page(FeedPageDto(emptyList(), false))
        override suspend fun article(slugOrId: String) = ArticleResult.NotFound
        override suspend fun search(query: String) = SearchResult.Found(SearchResultsDto(emptyList(), emptyList()))
        override suspend fun taxonomy() = TaxonomyResult.Found(TaxonomyDto(emptyList(), emptyList()))
        override suspend fun hub(kind: String, slug: String, page: Int) = HubResult.NotFound
    }

    private lateinit var nav: TestNavHostController

    private fun open(code: String): AskedFor {
        val people = AskedFor()
        val quiet = Quiet()
        compose.setContent {
            nav = TestNavHostController(LocalContext.current).apply {
                navigatorProvider.addNavigator(ComposeNavigator())
            }
            BookweenApp(
                feed = quiet, articles = quiet, discovery = quiet,
                people = people, session = signedOutSession(), profiles = FakeProfiles(),
                write = FakeWrite(), verification = FakeVerification(),
                messages = FakeMessages(), identities = FakeIdentities(),
                engagement = FakeEngagement(), notifications = FakeNotifications(),
                account = FakeAccount(),
                navController = nav,
            )
        }
        compose.waitForIdle()
        compose.runOnIdle { nav.navigate(Destinations.profileOf(code)) }
        compose.waitForIdle()
        return people
    }

    @Test
    fun `an ASCII code reaches the server unchanged`() {
        val people = open("imtiaz70")

        assertEquals(listOf("imtiaz70"), people.codes)
    }

    /**
     * The case that matters here: a Bengali name makes a Bengali code, and it
     * is the common one on this site rather than an edge case. The route is
     * built percent-encoded because a nav route is parsed as a URI; if it is
     * not decoded on the way back out, the app asks the server for
     * `%E0%A6%86...` and is told, correctly, that no such profile exists.
     */
    @Test
    fun `a Bengali code reaches the server as Bengali, not as percent-escapes`() {
        val people = open("আরিয়ানখান70")

        assertEquals(listOf("আরিয়ানখান70"), people.codes)
    }

    /** The founder's own account is the site's one digit-free code. */
    @Test
    fun `a code with no digits is still a code`() {
        val people = open("ariyankhan")

        assertEquals(listOf("ariyankhan"), people.codes)
    }
}
