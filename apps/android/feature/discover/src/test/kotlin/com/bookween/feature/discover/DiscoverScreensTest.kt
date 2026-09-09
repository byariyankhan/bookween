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

    /**
     * A category row and a topic row look identical and sit in the same list.
     * The only thing telling them apart is the string this screen passes back,
     * and getting it wrong sends every topic to the category endpoint — which
     * answers 404, so the reader sees "Not found" for a topic that exists.
     */
    @Test
    fun `browsing into a category asks for a category, and into a topic a topic`() {
        val opened = mutableListOf<Pair<String, String>>()
        compose.setContent {
            TaxonomyScreen(
                categories = listOf(entry("bhugol", "ভূগোল")),
                topics = listOf(entry("nod-nodi", "নদ-নদী")),
                onOpen = { kind, slug -> opened += kind to slug },
            )
        }

        compose.onNodeWithText("ভূগোল").performClick()
        compose.onNodeWithText("নদ-নদী").performClick()

        assertEquals(listOf("category" to "bhugol", "topic" to "nod-nodi"), opened)
    }

    @Test
    fun `an untouched search box invites a query instead of reporting none`() {
        compose.setContent { SearchScreen(query = "", articles = emptyList(), searched = false) }

        compose.onNodeWithText("Search articles and writers.").assertIsDisplayed()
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
