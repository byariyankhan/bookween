package com.bookween.core.design

import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.dp
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * The mark that draws itself, and the numbers it draws from.
 *
 * `BookweenLogoArt` is generated from the same `bookween-logo.json` that
 * lottie-web plays on the site, so most of what could go wrong here is caught
 * at generation — the script refuses to emit an animation it cannot express.
 * What it cannot catch is this side: the interpolation, the easing, and the
 * composable surviving a frame.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class AnimatedBookLogoTest {

    @get:Rule val compose = createComposeRule()

    @Test
    fun `the artwork is the site's own composition`() {
        // 73 frames at 30fps is 2.43s, and six pages turn in it. If the logo
        // is redrawn, these change together with the site's — and the
        // generator is what keeps them the same, not this assertion.
        assertEquals(73, BookweenLogoArt.FRAMES)
        assertEquals(30, BookweenLogoArt.FPS)
        assertEquals(6, BookweenLogoArt.turnStarts.size)
        assertEquals(2, BookweenLogoArt.pages.size)
        assertEquals(3, BookweenLogoArt.turn.size)
        assertEquals(2, BookweenLogoArt.turnEasing.size)
    }

    @Test
    fun `a page starts on the left half and ends on the right`() {
        // The turn is the whole animation: vertex 1 crosses from -78 (the left
        // page's outer edge) to +234 (the right page's), through the spine.
        val first = BookweenLogoArt.turn.first().vertices
        val last = BookweenLogoArt.turn.last().vertices
        assertTrue(first[2] < 0f, "the page does not start on the left: ${first[2]}")
        assertTrue(last[2] > 200f, "the page does not end on the right: ${last[2]}")
    }

    @Test
    fun `the easing is a curve, not a straight line`() {
        // Lottie's own control points. A linear fallback would draw the same
        // shapes on a different clock — the flip would feel mechanical, and
        // nothing would fail.
        for (curve in BookweenLogoArt.turnEasing) {
            assertEquals(4, curve.size)
            assertTrue(curve.any { it != 0f }, "an easing curve is all zeroes")
        }
    }

    @Test
    fun `it draws at any size, animating or still`() {
        compose.setContent {
            AnimatedBookLogo(modifier = Modifier.size(120.dp))
            AnimatedBookLogo(modifier = Modifier.size(32.dp), animate = false)
            // The auth screens' background decorations are not square.
            AnimatedBookLogo(modifier = Modifier.size(width = 208.dp, height = 128.dp))
        }

        compose.waitForIdle()
    }
}
