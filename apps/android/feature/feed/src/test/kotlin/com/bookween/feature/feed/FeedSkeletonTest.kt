package com.bookween.feature.feed

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import com.bookween.core.model.FeedPageDto
import com.bookween.core.network.FeedCursor
import com.bookween.core.network.FeedResult
import com.bookween.core.network.FeedSource
import kotlinx.coroutines.CompletableDeferred
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * What a reader looks at while the feed is in flight.
 *
 * It was a spinner in the middle of an empty screen — on every one of these
 * surfaces, while the site had been serving skeletons on three of them
 * (founder, 2026-09-10). A spinner says "wait"; the skeleton says "an article
 * card is coming, and it will be this shape".
 *
 * The clock is driven by hand throughout: the shimmer never ends, and
 * `waitForIdle()` with autoAdvance on would never return.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w360dp-h800dp")
class FeedSkeletonTest {

    @get:Rule val compose = createComposeRule()

    /** A feed that never answers, which is the state under test. */
    private class Pending : FeedSource {
        val gate = CompletableDeferred<FeedResult>()
        override suspend fun page(cursor: FeedCursor): FeedResult = gate.await()
    }

    @Test
    fun `a feed that has not answered shows cards, not a spinner`() {
        compose.mainClock.autoAdvance = false
        compose.setContent { FeedRoute(source = Pending()) }
        compose.mainClock.advanceTimeBy(16)

        compose.onNodeWithTag(FeedTags.SKELETON).assertIsDisplayed()
        // The spinner that used to be here carried the LOADING_MORE tag.
        compose.onAllNodesWithTag(FeedTags.LOADING_MORE).assertCountEquals(0)
    }

    @Test
    fun `the skeleton gives way to the real cards`() {
        val source = Pending()
        compose.mainClock.autoAdvance = false
        compose.setContent { FeedRoute(source = source) }
        compose.mainClock.advanceTimeBy(16)
        compose.onNodeWithTag(FeedTags.SKELETON).assertIsDisplayed()

        source.gate.complete(FeedResult.Page(FeedPageDto(listOf(post("p1")), hasMore = false)))
        compose.mainClock.advanceTimeBy(64)

        compose.onAllNodesWithTag(FeedTags.SKELETON).assertCountEquals(0)
        compose.onAllNodesWithTag(FeedTags.CARD).assertCountEquals(1)
    }

    private fun post(id: String) = com.bookween.core.model.PostPreviewDto(
        id = id, slug = id, title = "Title $id", excerpt = null, topic = null,
        thumbnailUrl = null, authorName = "আরিয়ান খান", authorImage = null,
        authorBadgeSlug = null, readMinutes = 4, publishedAt = null,
        publishedShort = "4 Sept 2026", views = 1, likes = 0, comments = 0,
        membersOnly = false,
    )
}
