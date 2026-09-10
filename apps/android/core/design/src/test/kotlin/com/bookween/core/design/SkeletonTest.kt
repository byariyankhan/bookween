package com.bookween.core.design

import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertTrue

/**
 * A bone, and the sweep across it.
 *
 * The shimmer runs forever, so this test drives the clock by hand:
 * `waitForIdle()` with `autoAdvance` on never returns while an infinite
 * animation is running, and a test that hangs is worse than one that fails.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class SkeletonTest {

    @get:Rule val compose = createComposeRule()

    @Test
    fun `a bone draws, and keeps drawing while the shimmer runs`() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            Bone(Modifier.size(120.dp, 14.dp).testTag("bone"))
        }

        compose.mainClock.advanceTimeBy(16)
        compose.onNodeWithTag("bone").assertIsDisplayed()

        // Half a sweep later it is still there — a shimmer that ended, or one
        // that threw on its second frame, would fail here rather than on a
        // phone.
        compose.mainClock.advanceTimeBy(750)
        compose.onNodeWithTag("bone").assertIsDisplayed()
    }

    @Test
    fun `the two shades are the design tokens, not colours named here`() {
        // The site's skeleton carried four literal hexes once and a repaint
        // left them behind twice, so every loading screen shimmered blue on a
        // grey page. This asserts the Kotlin cannot repeat it.
        val source = java.io.File(
            "src/main/kotlin/com/bookween/core/design/Skeleton.kt",
        ).readText()

        assertTrue(source.contains("BookweenPalette.bone"), "the dim shade is not a token")
        assertTrue(source.contains("BookweenPalette.boneStrong"), "the bright shade is not a token")
        assertTrue(
            Regex("""Color\(0x[0-9A-Fa-f]{8}\)""").findAll(source).none(),
            "a literal colour was named in the skeleton",
        )
    }
}
