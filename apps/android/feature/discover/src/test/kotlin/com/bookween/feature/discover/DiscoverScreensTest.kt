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
import org.robolectric.annotation.Config
import kotlin.test.assertEquals

/**
 * Robolectric's default screen is 320x470 at density 1, which is smaller than
 * any phone this app runs on and small enough that a screen laid out for a
 * real one has its lower half off the display — where `assertIsDisplayed`
 * fails on markup that is perfectly correct.
 *
 * 360x800 is the low end of what a real Android phone actually is, so a
 * failure here means the layout is wrong rather than the emulator is tiny.
 */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w360dp-h800dp")
class DiscoverScreensTest {

    @get:Rule val compose = createComposeRule()

    // ---- search: what search-results-page.tsx draws --------------------

    @Test
    fun `before anyone types, the box invites a query rather than reporting none`() {
        compose.setContent { SearchScreen(query = "", articles = emptyList(), searched = false) }

        compose.onNodeWithText("Search bookween").assertIsDisplayed()
        compose.onNodeWithText("Find articles by title or topic, and writers by name.").assertIsDisplayed()
    }

    /**
     * Both pills, always. The frame draws them whether or not anything has
     * been typed, and they are how a reader learns writers are searchable at
     * all — the first version showed them only after a search, so a screen
     * nobody had typed into offered no sign that Writers existed.
     */
    @Test
    fun `both filter pills are there before a search as well as after`() {
        compose.setContent { SearchScreen(query = "", articles = emptyList(), searched = false) }

        compose.onNodeWithTag(DiscoverTags.TAB_ARTICLES).assertIsDisplayed()
        compose.onNodeWithTag(DiscoverTags.TAB_WRITERS).assertIsDisplayed()
    }

    @Test
    fun `a search that found nothing names the query it found nothing for`() {
        compose.setContent { SearchScreen(query = "নদী", articles = emptyList(), searched = true) }

        compose.onNodeWithTag(DiscoverTags.EMPTY).assertIsDisplayed()
        compose.onNodeWithText("No results for \"নদী\"").assertIsDisplayed()
        compose.onNodeWithText("Try different keywords or check your spelling").assertIsDisplayed()
    }

    @Test
    fun `a search that ran reports how many it found`() {
        compose.setContent {
            SearchScreen(
                query = "নদী",
                articles = listOf(preview("a", "এক"), preview("b", "দুই")),
                searched = true,
            )
        }

        compose.onNodeWithText("2 results for “নদী”").assertIsDisplayed()
    }

    /** "1 results" is the kind of thing a reader notices and we do not. */
    @Test
    fun `one result is a result, not results`() {
        compose.setContent {
            SearchScreen(query = "নদী", articles = listOf(preview("a", "এক")), searched = true)
        }

        compose.onNodeWithText("1 result for “নদী”").assertIsDisplayed()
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
     * The box's own placeholder says "articles, writers, tags" and the empty
     * state says "and writers by name". Both were true of the payload and
     * false of the screen: `results.writers` was parsed, carried the whole way
     * here and dropped, so searching for a writer showed an empty page.
     */
    @Test
    fun `a writer the search found is shown the way the site shows one`() {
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
        compose.onNodeWithText("Writes about rivers.").assertIsDisplayed()
        // Followers FIRST, then articles — the site's order on this row.
        compose.onNodeWithText("12 followers · 3 articles").assertIsDisplayed()

        compose.onNodeWithText("আরিয়ান খান").performClick()

        // The CODE, which is the only address a profile has. The id would
        // route to /id/u1 and 404.
        assertEquals(listOf("আরিয়ানখান70"), opened)
    }

    @Test
    fun `a writer row carries its own Follow button, and it starts from the server`() {
        val toggled = mutableListOf<String>()
        compose.setContent {
            SearchScreen(
                query = "ariyan",
                articles = emptyList(),
                writers = listOf(writer("u1", "Ariyan", isFollowing = true)),
                searched = true,
                tab = SearchTab.WRITERS,
                following = setOf("u1"),
                onFollow = { toggled += it.id },
            )
        }

        compose.onNodeWithText("Following").assertIsDisplayed()
        compose.onNodeWithTag(DiscoverTags.FOLLOW).performClick()

        assertEquals(listOf("u1"), toggled)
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

        compose.onNodeWithText("No results for \"নদী\"").assertIsDisplayed()
    }

    @Test
    fun `the box can be cleared, and only offers to be when there is something in it`() {
        val typed = mutableListOf<String>()
        compose.setContent {
            SearchScreen(query = "নদী", articles = emptyList(), searched = true, onQueryChange = { typed += it })
        }

        compose.onNodeWithTag(DiscoverTags.CLEAR).performClick()

        assertEquals(listOf(""), typed)
    }

    @Test
    fun `an empty box has nothing to clear`() {
        compose.setContent { SearchScreen(query = "", articles = emptyList()) }

        compose.onNodeWithTag(DiscoverTags.CLEAR).assertDoesNotExist()
    }

    // ---- hubs ------------------------------------------------------------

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
