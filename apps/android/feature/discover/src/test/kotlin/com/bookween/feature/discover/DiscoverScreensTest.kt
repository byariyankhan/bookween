package com.bookween.feature.discover

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.bookween.core.model.TaxonomyHubDto
import com.bookween.core.network.HubResult
import kotlinx.coroutines.awaitCancellation
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import kotlin.test.assertEquals

@RunWith(RobolectricTestRunner::class)
class DiscoverScreensTest {

    @get:Rule val compose = createComposeRule()

    @Test
    fun `an untouched search box with no taxonomy invites a query instead of reporting none`() {
        compose.setContent { SearchScreen(query = "", articles = emptyList(), searched = false) }

        compose.onNodeWithText("Find articles by title or topic, and writers by name.").assertIsDisplayed()
    }

    /**
     * The taxonomy is the only way into a category or a topic from inside the
     * app — nothing else in the graph navigates to a hub — so this is not
     * decoration on an empty screen, it is the entry point.
     */
    @Test
    fun `before anyone types, the categories and topics are there to browse`() {
        val opened = mutableListOf<Pair<String, String>>()
        compose.setContent {
            SearchScreen(
                query = "",
                articles = emptyList(),
                categories = listOf(entry("bhugol", "ভূগোল")),
                topics = listOf(entry("nod-nodi", "নদ-নদী")),
                searched = false,
                onHub = { kind, slug -> opened += kind to slug },
            )
        }

        compose.onNodeWithTag(DiscoverTags.BROWSE).assertIsDisplayed()
        compose.onNodeWithText("Browse by category").assertIsDisplayed()

        compose.onNodeWithText("ভূগোল").performClick()
        compose.onNodeWithText("নদ-নদী").performClick()

        // The KIND, not only the slug. A topic opened as a category shows the
        // wrong hub and looks entirely plausible doing it.
        assertEquals(listOf("category" to "bhugol", "topic" to "nod-nodi"), opened)
    }

    @Test
    fun `a search that found nothing names the query it found nothing for`() {
        compose.setContent { SearchScreen(query = "নদী", articles = emptyList(), searched = true) }

        compose.onNodeWithTag(DiscoverTags.EMPTY).assertIsDisplayed()
        compose.onNodeWithText("No articles match “নদী”.").assertIsDisplayed()
    }

    @Test
    fun `results are the cards the feed draws, not a second card of their own`() {
        compose.setContent {
            SearchScreen(query = "নদী", articles = listOf(preview("nodi", "নদীর কথা")), searched = true)
        }

        compose.onNodeWithTag(DiscoverTags.RESULTS).assertIsDisplayed()
        compose.onNodeWithText("নদীর কথা").assertIsDisplayed()
    }

    /**
     * The screen's own placeholder says "articles, writers, tags" and its
     * empty state says "and writers by name". Both were true of the payload
     * and false of the screen: `results.writers` was parsed, carried here and
     * dropped, so searching for a writer showed an empty page.
     */
    @Test
    fun `a writer the search found is shown, with what they have written`() {
        val opened = mutableListOf<String>()
        compose.setContent {
            SearchScreen(
                query = "ariyan",
                articles = emptyList(),
                writers = listOf(writer("u1", "আরিয়ান খান", code = "আরিয়ানখান70")),
                searched = true,
                tab = SearchTab.WRITERS,
                onWriter = { opened += it },
            )
        }

        compose.onNodeWithTag(DiscoverTags.WRITERS).assertIsDisplayed()
        compose.onNodeWithText("আরিয়ান খান").assertIsDisplayed()
        compose.onNodeWithText("3 articles · 12 followers").assertIsDisplayed()

        compose.onNodeWithText("আরিয়ান খান").performClick()

        // The CODE, which is the only address a profile has. The id would
        // route to /id/u1 and 404.
        assertEquals(listOf("আরিয়ানখান70"), opened)
    }

    @Test
    fun `one article and one follower are not pluralised`() {
        compose.setContent {
            SearchScreen(
                query = "ariyan",
                articles = emptyList(),
                writers = listOf(writer("u1", "Ariyan", articles = 1, followers = 1)),
                searched = true,
                tab = SearchTab.WRITERS,
            )
        }

        compose.onNodeWithText("1 article · 1 follower").assertIsDisplayed()
    }

    /**
     * A writer row with no code is not a link. A profile lives at /id/{code}
     * and nowhere else, so a row that navigated anyway would open a 404.
     */
    @Test
    fun `a writer with no profile code is not something to tap`() {
        val opened = mutableListOf<String>()
        compose.setContent {
            SearchScreen(
                query = "ariyan",
                articles = emptyList(),
                writers = listOf(writer("u1", "No Code", code = null)),
                searched = true,
                tab = SearchTab.WRITERS,
                onWriter = { opened += it },
            )
        }

        compose.onNodeWithText("No Code").performClick()

        assertEquals(emptyList(), opened)
    }

    /**
     * The count on the other tab is the reason to look at it. Without it a
     * search that found three writers and no articles reads as a search that
     * found nothing.
     */
    @Test
    fun `each tab carries its own count, and the empty tab says which is empty`() {
        val tabs = mutableListOf<SearchTab>()
        compose.setContent {
            SearchScreen(
                query = "ariyan",
                articles = emptyList(),
                writers = listOf(writer("u1", "Ariyan"), writer("u2", "Another")),
                searched = true,
                onTab = { tabs += it },
            )
        }

        compose.onNodeWithText("Articles 0").assertIsDisplayed()
        compose.onNodeWithText("Writers 2").assertIsDisplayed()
        compose.onNodeWithText("No articles match “ariyan”.").assertIsDisplayed()

        compose.onNodeWithTag(DiscoverTags.TAB_WRITERS).performClick()

        assertEquals(listOf(SearchTab.WRITERS), tabs)
    }

    @Test
    fun `the writers tab with no writers says so rather than showing nothing`() {
        compose.setContent {
            SearchScreen(
                query = "নদী",
                articles = listOf(preview("nodi", "নদীর কথা")),
                searched = true,
                tab = SearchTab.WRITERS,
            )
        }

        compose.onNodeWithText("No writers match “নদী”.").assertIsDisplayed()
    }

    /** Tabs over a screen nobody has searched are furniture. */
    @Test
    fun `there are no tabs before a search has run`() {
        compose.setContent {
            SearchScreen(query = "", articles = emptyList(), categories = listOf(entry("bhugol", "ভূগোল")))
        }

        compose.onNodeWithTag(DiscoverTags.TAB_ARTICLES).assertDoesNotExist()
    }

    /**
     * The bar has to say something the moment a deep link opens it, and the
     * only thing known then is the slug from the URL.
     */
    @Test
    fun `a hub still loading shows the slug rather than an empty bar`() {
        val stalled = object : FakeDiscoverySource() {
            override suspend fun hub(kind: String, slug: String, page: Int): HubResult = awaitCancellation()
        }
        compose.setContent { HubRoute(kind = "topic", slug = "nod-nodi", source = stalled) }

        compose.onNodeWithTag(DiscoverTags.HUB_TITLE).assertIsDisplayed()
        compose.onNodeWithText("nod-nodi").assertIsDisplayed()
    }

    @Test
    fun `a hub that loaded shows its label and, for a topic, its category`() {
        val loaded = object : FakeDiscoverySource() {
            override suspend fun hub(kind: String, slug: String, page: Int) = HubResult.Found(
                TaxonomyHubDto(
                    kind = kind,
                    slug = slug,
                    label = "নদ-নদী",
                    topics = emptyList(),
                    parentSlug = "bhugol",
                    parentLabel = "ভূগোল",
                    posts = listOf(preview("nodi", "নদীর কথা")),
                    total = 1,
                    page = 1,
                    pageCount = 1,
                ),
            )
        }
        compose.setContent { HubRoute(kind = "topic", slug = "nod-nodi", source = loaded) }

        compose.onNodeWithText("নদ-নদী").assertIsDisplayed()
        compose.onNodeWithText("ভূগোল").assertIsDisplayed()
        compose.onNodeWithText("নদীর কথা").assertIsDisplayed()
    }

    @Test
    fun `a hub with no articles says so instead of showing an empty page`() {
        val empty = object : FakeDiscoverySource() {
            override suspend fun hub(kind: String, slug: String, page: Int) = HubResult.Found(
                TaxonomyHubDto("category", slug, "ভূগোল", emptyList(), null, null, emptyList(), 0, 1, 1),
            )
        }
        compose.setContent { HubRoute(kind = "category", slug = "bhugol", source = empty) }

        compose.onNodeWithText("Nothing published here yet.").assertIsDisplayed()
    }

    @Test
    fun `a hub the server does not have says so`() {
        val missing = object : FakeDiscoverySource() {
            override suspend fun hub(kind: String, slug: String, page: Int) = HubResult.NotFound
        }
        compose.setContent { HubRoute(kind = "topic", slug = "gone", source = missing) }

        compose.onNodeWithText("Not found").assertIsDisplayed()
    }
}
