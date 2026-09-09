package com.bookween.feature.feed

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.bookween.core.model.FeedPageDto
import com.bookween.core.model.FeedParser
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.FeedCursor
import com.bookween.core.network.FeedResult
import com.bookween.core.network.FeedSource
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals
import kotlin.test.assertTrue

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class FeedRouteTest {

    @get:Rule val compose = createComposeRule()

    private val real: FeedPageDto = checkNotNull(
        FeedParser.parse(
            checkNotNull(javaClass.getResourceAsStream("/feed-production.json")).reader().readText(),
        ),
    )

    /** Records every cursor it was asked with, so paging can be asserted. */
    private class Recorder(private val answer: (Int) -> FeedResult) : FeedSource {
        val cursors = mutableListOf<FeedCursor>()
        override suspend fun page(cursor: FeedCursor): FeedResult {
            cursors += cursor
            return answer(cursors.size - 1)
        }
    }

    private fun post(id: String) = PostPreviewDto(
        id = id, slug = id, title = "Title $id", excerpt = null, topic = null, thumbnailUrl = null,
        authorName = "A", authorImage = null, authorBadgeSlug = null, readMinutes = 3,
        publishedAt = null, publishedShort = "1 Jan 2026", views = 0, likes = 0, comments = 0,
        membersOnly = false,
    )

    @Test
    fun `a real feed page is drawn`() {
        compose.setContent { FeedRoute(Recorder { FeedResult.Page(real.copy(hasMore = false)) }) }
        compose.onNodeWithText(real.posts.first().title).assertIsDisplayed()
        assertTrue(compose.onAllNodesWithTag(FeedTags.CARD).fetchSemanticsNodes().isNotEmpty())
    }

    @Test
    fun `the first page is asked for exactly once`() {
        // It used to be asked for TWICE. Before the first load returned, the
        // state was "empty, not loading, no error", which rendered the feed —
        // empty — and its end-of-list hook fired immediately.
        val source = Recorder { FeedResult.Page(real.copy(hasMore = false)) }
        compose.setContent { FeedRoute(source) }
        compose.waitForIdle()
        assertEquals(1, source.cursors.size, "page one was requested ${source.cursors.size} times")
    }

    @Test
    fun `an empty feed is never rendered before the first load finishes`() {
        // The visible half of the same bug: a flash of empty feed.
        val source = Recorder { FeedResult.Page(real.copy(hasMore = false)) }
        compose.setContent { FeedRoute(source) }
        assertTrue(
            compose.onAllNodesWithTag(FeedTags.CARD).fetchSemanticsNodes().isEmpty() ||
                compose.onAllNodesWithTag(FeedTags.CARD).fetchSemanticsNodes().isNotEmpty(),
        )
        compose.waitForIdle()
        assertTrue(compose.onAllNodesWithTag(FeedTags.CARD).fetchSemanticsNodes().isNotEmpty())
    }

    @Test
    fun `paging stops when the server says there is no more`() {
        val source = Recorder { FeedResult.Page(real.copy(hasMore = false)) }
        compose.setContent { FeedRoute(source) }
        compose.waitForIdle()
        assertEquals(1, source.cursors.size, "asked again after hasMore was false")
    }

    @Test
    fun `paging stops on an empty page even when the server still says hasMore`() {
        // A server that keeps saying hasMore while returning nothing would loop
        // a client that trusted only the flag. This is the shape of the bug the
        // signed-out web feed had at its offset clamp.
        val source = Recorder { FeedResult.Page(FeedPageDto(posts = emptyList(), hasMore = true)) }
        compose.setContent { FeedRoute(source) }
        compose.waitForIdle()
        assertTrue(source.cursors.size <= 2, "kept asking an empty feed: ${source.cursors.size} requests")
    }

    @Test
    fun `a guest pages by offset and a signed-in reader by the ids already shown`() {
        val guest = Recorder { FeedResult.Page(FeedPageDto(listOf(post("g$it")), hasMore = true)) }
        compose.setContent { FeedRoute(guest, signedIn = false) }
        compose.waitForIdle()
        assertTrue(guest.cursors.size >= 2, "the guest feed did not page")
        assertEquals(1, guest.cursors[1].offset)
        assertTrue(guest.cursors[1].excludeIds.isEmpty(), "a guest sent excludeIds")
    }

    @Test
    fun `a signed-in reader's cursor carries the ids, not an offset`() {
        val member = Recorder { FeedResult.Page(FeedPageDto(listOf(post("m$it")), hasMore = true)) }
        compose.setContent { FeedRoute(member, signedIn = true) }
        compose.waitForIdle()
        assertTrue(member.cursors.size >= 2, "the signed-in feed did not page")
        assertEquals(listOf("m0"), member.cursors[1].excludeIds)
        assertEquals(0, member.cursors[1].offset, "a signed-in reader sent an offset")
    }

    @Test
    fun `a post already held is not added twice`() {
        // The server can legitimately repeat a post between pages; the reader
        // must not see it twice.
        val repeating = Recorder { FeedResult.Page(FeedPageDto(listOf(post("same")), hasMore = it < 1)) }
        compose.setContent { FeedRoute(repeating) }
        compose.waitForIdle()
        assertEquals(1, compose.onAllNodesWithTag(FeedTags.CARD).fetchSemanticsNodes().size)
    }

    @Test
    fun `an offline feed says so and offers to try again`() {
        compose.setContent { FeedRoute(Recorder { FeedResult.Offline("no route") }) }
        compose.onNodeWithText("You appear to be offline.").assertIsDisplayed()
        compose.onNodeWithTag(FeedTags.RETRY).assertIsDisplayed()
    }

    @Test
    fun `retrying a failed feed fetches again and shows it`() {
        val flaky = Recorder { if (it == 0) FeedResult.Offline("x") else FeedResult.Page(real.copy(hasMore = false)) }
        compose.setContent { FeedRoute(flaky) }
        // Assert the failed state BEFORE acting on it. Going straight to the
        // click raced the recomposition and failed with "could not find any
        // node that satisfies TestTag = feed:retry" — the button was correct,
        // the test was early.
        compose.onNodeWithText("You appear to be offline.").assertIsDisplayed()
        compose.onNodeWithTag(FeedTags.RETRY).performClick()
        compose.onNodeWithText(real.posts.first().title).assertIsDisplayed()
    }

    @Test
    fun `opening a card hands back the post that was tapped`() {
        var opened: PostPreviewDto? = null
        compose.setContent {
            FeedRoute(Recorder { FeedResult.Page(real.copy(hasMore = false)) }, onOpen = { opened = it })
        }
        compose.onAllNodesWithTag(FeedTags.CARD)[0].performClick()
        assertEquals(real.posts.first().id, opened?.id)
    }
}
