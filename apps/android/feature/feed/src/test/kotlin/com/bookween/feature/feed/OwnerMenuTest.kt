package com.bookween.feature.feed

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import com.bookween.core.model.FeedPageDto
import com.bookween.core.model.FeedParser
import com.bookween.core.model.PostPreviewDto
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * The author's own menu on their own card.
 *
 * The founder reported on 2026-09-10 that a published article could not be
 * edited or deleted from the app at all: the site draws Edit / Change cover /
 * Delete on an author's own cards and on the article page, and none of it had
 * been ported. Change cover is still not here — it uploads under the
 * article's own key and then PATCHes the post, which is a flow rather than a
 * row — and these are the two he named.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class OwnerMenuTest {

    @get:Rule val compose = createComposeRule()

    private val page: FeedPageDto = checkNotNull(
        FeedParser.parse(
            checkNotNull(javaClass.getResourceAsStream("/feed-production.json")).reader().readText(),
        ),
    )

    private val post: PostPreviewDto = page.posts.first()

    @Test
    fun `a visitor's card has no kebab at all`() {
        compose.setContent { FeedScreen(posts = listOf(post)) }
        assertTrue(compose.onAllNodesWithTag(FeedTags.MANAGE).fetchSemanticsNodes().isEmpty())
    }

    @Test
    fun `the author's card opens a menu that edits and deletes`() {
        var edited: String? = null
        var deleted: String? = null
        compose.setContent {
            FeedScreen(
                posts = listOf(post),
                owner = { p ->
                    PostOwnerActions(onEdit = { edited = p.id }, onDelete = { deleted = p.id })
                },
            )
        }
        compose.onNodeWithTag(FeedTags.MANAGE).assertIsDisplayed().performClick()
        compose.onNodeWithTag(FeedTags.MANAGE_EDIT).assertIsDisplayed()
        compose.onNodeWithTag(FeedTags.MANAGE_DELETE).performClick()
        assertEquals(post.id, deleted, "Delete reached nothing")
        assertEquals(null, edited)

        compose.onNodeWithTag(FeedTags.MANAGE).performClick()
        compose.onNodeWithTag(FeedTags.MANAGE_EDIT).performClick()
        assertEquals(post.id, edited, "Edit reached nothing")
    }

    @Test
    fun `opening the menu does not open the article underneath it`() {
        var opened = false
        compose.setContent {
            FeedScreen(
                posts = listOf(post),
                onOpen = { opened = true },
                owner = { PostOwnerActions(onEdit = {}, onDelete = {}) },
            )
        }
        compose.onNodeWithTag(FeedTags.MANAGE).performClick()
        assertTrue(!opened, "the kebab's tap fell through to the card")
    }
}
