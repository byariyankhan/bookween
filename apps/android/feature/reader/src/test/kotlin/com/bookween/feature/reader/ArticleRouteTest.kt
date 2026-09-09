package com.bookween.feature.reader

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.bookween.core.model.ArticleParser
import com.bookween.core.network.ArticleResult
import com.bookween.core.network.ArticleSource
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals

/**
 * The states a reader can actually be in, drawn.
 *
 * The article here is the real production response, so "the API's article
 * reaches the screen" is checked end to end short of the socket — and the
 * socket itself is covered by HttpArticleSourceTest against a real server.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ArticleRouteTest {

    @get:Rule val compose = createComposeRule()

    private val real = checkNotNull(
        ArticleParser.parse(
            checkNotNull(javaClass.getResourceAsStream("/article-production.json")).reader().readText(),
        ),
    )

    private fun sourceOf(vararg results: ArticleResult): ArticleSource {
        val queue = ArrayDeque(results.toList())
        return object : ArticleSource {
            override suspend fun article(slugOrId: String) =
                if (queue.size > 1) queue.removeFirst() else queue.first()
        }
    }

    @Test
    fun `a real article from the API is drawn`() {
        compose.setContent { ArticleRoute("slug", sourceOf(ArticleResult.Found(real))) }
        compose.onNodeWithText("মানুষের চোখ এড়ানো যায়, আল্লাহর দৃষ্টি নয়।").assertIsDisplayed()
        compose.onNodeWithText("Chowdhury Imtiaz").assertIsDisplayed()
        // The view count is its own node with the eye beside it, and the date
        // the SERVER formatted follows — never a raw ISO instant.
        compose.onNodeWithText("13").assertIsDisplayed()
        compose.onNodeWithText("August 31, 2026 · 9 min read").assertIsDisplayed()
    }

    @Test
    fun `a missing article is told plainly and offers no pointless retry`() {
        compose.setContent { ArticleRoute("slug", sourceOf(ArticleResult.NotFound)) }
        compose.onNodeWithText("This article isn't available.").assertIsDisplayed()
        compose.onNodeWithTag(ReaderTags.RETRY).assertDoesNotExist()
    }

    @Test
    fun `being offline offers a retry, because waiting helps`() {
        compose.setContent { ArticleRoute("slug", sourceOf(ArticleResult.Offline("no route"))) }
        compose.onNodeWithText("You appear to be offline.").assertIsDisplayed()
        compose.onNodeWithTag(ReaderTags.RETRY).assertIsDisplayed()
    }

    @Test
    fun `retrying actually re-fetches, and a recovered connection shows the article`() {
        compose.setContent {
            ArticleRoute("slug", sourceOf(ArticleResult.Offline("no route"), ArticleResult.Found(real)))
        }
        compose.onNodeWithText("You appear to be offline.").assertIsDisplayed()
        compose.onNodeWithTag(ReaderTags.RETRY).performClick()
        compose.onNodeWithText("মানুষের চোখ এড়ানো যায়, আল্লাহর দৃষ্টি নয়।").assertIsDisplayed()
    }

    @Test
    fun `the three authentication states each get their own words`() {
        // authentication.md again: a suspended reader sent to the verification
        // screen never gets out of it.
        assertEquals(
            "Sign in to read this.",
            (ArticleResult.NotAuthenticated.toUiState() as ArticleUiState.Error).message,
        )
        assertEquals(
            "Verify your email address to read this.",
            (ArticleResult.NotVerified.toUiState() as ArticleUiState.Error).message,
        )
        assertEquals(
            "This article isn't available.",
            (ArticleResult.NotFound.toUiState() as ArticleUiState.Error).message,
        )
    }

    @Test
    fun `a rate limit repeats the server's own wait`() {
        val withHint = ArticleResult.RateLimited(30).toUiState() as ArticleUiState.Error
        assertEquals("Too many requests. Try again in 30 seconds.", withHint.message)
        assertEquals(true, withHint.retryable)
        val without = ArticleResult.RateLimited(null).toUiState() as ArticleUiState.Error
        assertEquals("Too many requests. Try again shortly.", without.message)
    }

    @Test
    fun `only the errors worth retrying offer a retry`() {
        for (result in listOf(ArticleResult.NotFound, ArticleResult.NotAuthenticated, ArticleResult.NotVerified)) {
            assertEquals(false, (result.toUiState() as ArticleUiState.Error).retryable, "$result")
        }
        for (result in listOf(
            ArticleResult.Offline("x"), ArticleResult.Failed("x"), ArticleResult.RateLimited(null),
        )) {
            assertEquals(true, (result.toUiState() as ArticleUiState.Error).retryable, "$result")
        }
    }
}
