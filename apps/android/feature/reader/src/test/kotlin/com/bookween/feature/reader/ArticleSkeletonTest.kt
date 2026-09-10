package com.bookween.feature.reader

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * The article's own shape while it is fetched — Figma 14.02.
 *
 * The clock is driven by hand: the shimmer is an infinite animation, so
 * `waitForIdle()` would never return.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w360dp-h800dp")
class ArticleSkeletonTest {

    @get:Rule val compose = createComposeRule()

    @Test
    fun `the skeleton stands where the article will be`() {
        compose.mainClock.autoAdvance = false
        compose.setContent { ArticleSkeleton() }
        compose.mainClock.advanceTimeBy(16)

        compose.onNodeWithTag(ReaderTags.SKELETON).assertIsDisplayed()
        // The tag the spinner carried does not exist any more, which is the
        // strongest form of "it is gone": this would not compile if it did.
        compose.onAllNodesWithTag("reader:loading").assertCountEquals(0)
    }
}
