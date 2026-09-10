package com.bookween.app

import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performScrollToIndex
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
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.FeedCursor
import com.bookween.core.network.FeedResult
import com.bookween.core.network.FeedSource
import com.bookween.feature.feed.FeedTags
import com.bookween.core.session.BookweenSession
import kotlinx.coroutines.runBlocking
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import kotlin.test.assertTrue

/**
 * Which cursor the feed pages by.
 *
 * `getHomeFeedPage` IGNORES `offset` when there is a session and pages by the
 * ids already shown; a signed-in reader on the offset cursor is served the
 * same ranked page for every "load more", every card is filtered out as a
 * duplicate, and the feed stops at page one with nothing on screen to say so.
 * The graph left FeedRoute's `signedIn` at its default `false`, so that is
 * exactly what shipped.
 */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w360dp-h800dp")
class FeedCursorTest {

    @get:Rule val compose = createComposeRule()

    /** Records the cursor each page was asked for with. */
    private class Pages : FeedSource {
        val cursors = mutableListOf<FeedCursor>()
        override suspend fun page(cursor: FeedCursor): FeedResult {
            cursors += cursor
            val start = cursors.size * 2
            return FeedResult.Page(
                FeedPageDto(listOf(card("p$start"), card("p${start + 1}")), hasMore = true),
            )
        }

        private fun card(id: String) = PostPreviewDto(
            id = id, slug = id, title = id, excerpt = null, topic = null, thumbnailUrl = null,
            authorName = "আরিয়ান খান", authorImage = null, authorBadgeSlug = null, readMinutes = 4,
            publishedAt = null, publishedShort = "27 Aug 2026",
            views = 0, likes = 0, comments = 0, membersOnly = false,
        )
    }

    /** Nothing else this test touches answers anything. */
    private class Quiet : ArticleSource, DiscoverySource {
        override suspend fun article(slugOrId: String) = ArticleResult.NotFound
        override suspend fun search(query: String) = SearchResult.Found(SearchResultsDto(emptyList(), emptyList()))
        override suspend fun taxonomy() = TaxonomyResult.Found(TaxonomyDto(emptyList(), emptyList()))
        override suspend fun hub(kind: String, slug: String, page: Int) = HubResult.NotFound
    }

    private fun launch(session: BookweenSession): Pages {
        // MainActivity does this before setContent; without it the state sits
        // at Unknown and every screen behaves as though nobody is signed in.
        runBlocking { session.restore() }
        val feed = Pages()
        val quiet = Quiet()
        compose.setContent {
            val nav = TestNavHostController(LocalContext.current).apply {
                navigatorProvider.addNavigator(ComposeNavigator())
            }
            BookweenApp(
                feed = feed, articles = quiet, discovery = quiet,
                people = FakePeople(), session = session, profiles = FakeProfiles(),
                write = FakeWrite(), verification = FakeVerification(),
                messages = FakeMessages(), identities = FakeIdentities(),
                engagement = FakeEngagement(), notifications = FakeNotifications(),
                account = FakeAccount(),
                navController = nav,
            )
        }
        compose.waitForIdle()
        // The end-of-list sentinel fires once as it composes, and on the very
        // first frame that is while the first page is still in flight — so it
        // is spent for nothing. A reader scrolls; this scrolls.
        compose.onNodeWithTag(FeedTags.LIST).performScrollToIndex(1)
        compose.waitForIdle()
        return feed
    }

    @Test
    fun `a signed-in reader pages by the ids already shown`() {
        val feed = launch(signedInSession())

        assertTrue(feed.cursors.size >= 2, "only ${feed.cursors.size} page(s) asked for: ${feed.cursors}")
        // The FIRST page is the same either way; what matters is that the
        // cursor for a later one carries ids rather than an offset.
        val later = feed.cursors.drop(1)
        assertTrue(
            later.isEmpty() || later.all { it.excludeIds.isNotEmpty() && it.offset == 0 },
            "a signed-in feed paged by offset: $later",
        )
    }

    @Test
    fun `a signed-out visitor pages by offset`() {
        val feed = launch(signedOutSession())

        val later = feed.cursors.drop(1)
        assertTrue(
            later.isEmpty() || later.all { it.excludeIds.isEmpty() && it.offset > 0 },
            "a signed-out feed paged by ids: $later",
        )
    }
}
