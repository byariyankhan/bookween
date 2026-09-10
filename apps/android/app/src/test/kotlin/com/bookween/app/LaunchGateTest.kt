package com.bookween.app

import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.navigation.compose.ComposeNavigator
import androidx.navigation.testing.TestNavHostController
import com.bookween.core.model.FeedPageDto
import com.bookween.core.model.ProfileDto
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
import com.bookween.core.network.ProfileResult
import com.bookween.core.network.SearchResult
import com.bookween.core.network.SessionResult
import com.bookween.core.network.TaxonomyResult
import com.bookween.core.session.BookweenSession
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import kotlin.test.assertEquals

/**
 * Where the app opens.
 *
 * This is `proxy.ts`'s job on the web, done here because there is no gate
 * between an app and its own screens. The order is the site's, and the order
 * is the whole rule: suspension, then verification, then onboarding, then the
 * feed. Asking them in any other order sends a reader somewhere they cannot
 * act — an unverified account taken to the interests picker, for instance,
 * where every save answers 403.
 */
@RunWith(RobolectricTestRunner::class)
class LaunchGateTest {

    @get:Rule val compose = createComposeRule()

    private class Sources : DiscoverySource, ArticleSource, FeedSource {
        override suspend fun hub(kind: String, slug: String, page: Int) =
            HubResult.Found(TaxonomyHubDto(kind, slug, slug, emptyList(), null, null, emptyList(), 0, 1, 1))
        override suspend fun article(slugOrId: String) = ArticleResult.NotFound
        override suspend fun search(query: String) = SearchResult.Found(SearchResultsDto(emptyList(), emptyList()))
        override suspend fun taxonomy() = TaxonomyResult.Found(TaxonomyDto(emptyList(), emptyList()))
        override suspend fun page(cursor: FeedCursor) = FeedResult.Page(FeedPageDto(emptyList(), hasMore = false))
    }

    private lateinit var nav: TestNavHostController

    private val write = FakeWrite()
    private val verification = FakeVerification()

    private fun openWith(session: BookweenSession, profiles: FakeProfiles): String? {
        val sources = Sources()
        compose.setContent {
            nav = TestNavHostController(LocalContext.current).apply {
                navigatorProvider.addNavigator(ComposeNavigator())
            }
            BookweenApp(
                feed = sources, articles = sources, discovery = sources, people = FakePeople(),
                session = session, profiles = profiles,
                write = write, verification = verification,
                messages = FakeMessages(), identities = FakeIdentities(),
                engagement = FakeEngagement(), notifications = FakeNotifications(), account = FakeAccount(), navController = nav,
            )
        }
        compose.waitForIdle()
        return compose.runOnIdle { nav.currentBackStackEntry?.destination?.route }
    }

    private fun profileMissing(
        interests: List<String> = emptyList(),
        languages: List<String> = emptyList(),
        countryCode: String? = null,
        regionCode: String? = null,
    ) = FakeProfiles(ProfileDto("", "", countryCode, regionCode, interests, languages))

    /** A reader who has never signed in reads freely. The site lets them. */
    @Test
    fun `signed out, the app opens on the feed`() {
        assertEquals(Destinations.FEED, openWith(signedOutSession(), FakeProfiles()))
    }

    /**
     * Verification comes before onboarding, and that ordering is load-bearing:
     * an unverified account is answered 403 by every profile write, so the
     * interests picker would be a screen whose only button cannot work.
     */
    @Test
    fun `an unverified account goes to the code screen, not to onboarding`() {
        val route = openWith(signedInSession(emailVerified = false), profileMissing())

        assertEquals(Destinations.VERIFY_EMAIL, route)
    }

    @Test
    fun `a verified account with nothing answered starts at interests`() {
        assertEquals(Destinations.ONBOARDING_INTERESTS, openWith(signedInSession(), profileMissing()))
    }

    /** Half-finished means back to the step they stopped at, not to the start. */
    @Test
    fun `interests answered means the language step`() {
        assertEquals(
            Destinations.ONBOARDING_LANGUAGE,
            openWith(signedInSession(), profileMissing(interests = listOf("history"))),
        )
    }

    @Test
    fun `interests and languages answered means the location step`() {
        assertEquals(
            Destinations.ONBOARDING_LOCATION,
            openWith(signedInSession(), profileMissing(listOf("history"), listOf("bengali"))),
        )
    }

    /**
     * Half a location is not a location — the server refuses one code without
     * the other, so an app that let a country alone count as done would send a
     * reader to a feed the site would have kept them out of.
     */
    @Test
    fun `a country with no region is still the location step`() {
        assertEquals(
            Destinations.ONBOARDING_LOCATION,
            openWith(
                signedInSession(),
                profileMissing(listOf("history"), listOf("bengali"), countryCode = "BD"),
            ),
        )
    }

    @Test
    fun `a finished account goes straight to the feed`() {
        assertEquals(Destinations.FEED, openWith(signedInSession(), FakeProfiles()))
    }

}
