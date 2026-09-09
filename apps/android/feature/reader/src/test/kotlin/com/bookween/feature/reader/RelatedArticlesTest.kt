package com.bookween.feature.reader

import androidx.compose.material3.Text
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.bookween.core.model.PostPreviewDto
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * What to read next.
 *
 * The server has sent `suggested` with every article since the endpoint
 * existed; the app parsed none of it, so an article ended at its last
 * paragraph and a reader who finished one had nowhere to go but back.
 *
 * 360x800 rather than Robolectric's 320x470 default, which is smaller than any
 * phone this runs on and puts correct markup off the bottom of the display.
 */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w360dp-h800dp")
class RelatedArticlesTest {

    @get:Rule val compose = createComposeRule()

    private fun post(n: Int) = PostPreviewDto(
        id = "p$n", slug = "p$n", title = "Suggestion $n", excerpt = null, topic = null,
        thumbnailUrl = null, authorName = "আরিয়ান খান", authorImage = null, authorBadgeSlug = null,
        readMinutes = 4, publishedAt = null, publishedShort = "27 Aug 2026",
        views = 0, likes = 0, comments = 0, membersOnly = false,
    )

    /** The card is a slot, so the test can name what it drew without the feed. */
    private fun show(count: Int) {
        compose.setContent {
            RelatedArticles(List(count) { post(it + 1) }) { Text(it.title) }
        }
    }

    @Test
    fun `three at a time, the way the site collapses them`() {
        show(7)

        compose.onNodeWithTag(ReaderTags.RELATED).assertIsDisplayed()
        compose.onNodeWithText("Related Articles").assertIsDisplayed()
        compose.onNodeWithText("Suggestion 3").assertIsDisplayed()
        compose.onNodeWithText("Suggestion 4").assertDoesNotExist()
    }

    @Test
    fun `See more opens it to seven, and See less closes it again`() {
        show(9)

        compose.onNodeWithTag(ReaderTags.RELATED_TOGGLE).performClick()

        compose.onNodeWithText("Suggestion 7").assertIsDisplayed()
        // Seven, not nine: the site's own cap on the expanded list.
        compose.onNodeWithText("Suggestion 8").assertDoesNotExist()

        compose.onNodeWithTag(ReaderTags.RELATED_TOGGLE).performClick()

        compose.onNodeWithText("Suggestion 4").assertDoesNotExist()
    }

    /** Nothing to suggest is no heading, not an empty "Related Articles". */
    @Test
    fun `an article with no suggestions draws no section`() {
        show(0)

        compose.onNodeWithTag(ReaderTags.RELATED).assertDoesNotExist()
    }

    /** Three or fewer is the whole list; there is nothing for a toggle to do. */
    @Test
    fun `three suggestions get no See more`() {
        show(3)

        compose.onNodeWithTag(ReaderTags.RELATED_TOGGLE).assertDoesNotExist()
    }
}
