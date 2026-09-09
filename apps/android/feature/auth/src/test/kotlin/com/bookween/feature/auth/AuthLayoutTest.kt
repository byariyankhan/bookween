package com.bookween.feature.auth

import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.onNodeWithTag
import com.bookween.core.design.PrimaryButton
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs
import kotlin.test.assertTrue

/**
 * How much of the screen the auth screens actually use.
 *
 * The founder found this on a real phone: the form sat in a narrow column
 * with wide empty margins down both sides. The cause was two measurements
 * saying the same thing — 24dp of padding AND `widthIn(max = 327.dp)`. On the
 * 375dp frame 375 - 24 - 24 is 327, so the cap looked harmless; on a 412dp
 * phone the column stayed 327 and the gutters grew to 42dp.
 *
 * So this asserts the RULE rather than one screen's pixels: 16dp each side,
 * whatever the device is, and a submit button that is the rest of the width.
 * A cap that creeps back in fails at the widest size here and nowhere else,
 * which is exactly how it got in.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class AuthLayoutTest {

    @get:Rule val compose = createComposeRule()

    private fun assertFluid(screenWidth: Int) {
        compose.setContent {
            AuthShell(heading = "Log in", subtitle = { AuthSubtitle("Log in to continue.") }) {
                PrimaryButton(label = "Log In", busy = false, onClick = {}, tag = AuthTags.SUBMIT)
            }
        }
        compose.waitForIdle()

        val button = compose.onNodeWithTag(AuthTags.SUBMIT).getUnclippedBoundsInRoot()
        val left = button.left.value
        val right = screenWidth - button.right.value

        assertTrue(abs(left - 16f) < 1f, "left gutter was ${left}dp at ${screenWidth}dp, not 16")
        assertTrue(abs(right - 16f) < 1f, "right gutter was ${right}dp at ${screenWidth}dp, not 16")
        // The rest of the screen, not a fixed measure.
        val width = button.right.value - button.left.value
        val expected = (screenWidth - 32).toFloat()
        assertTrue(
            abs(width - expected) < 1f,
            "content was ${width}dp at ${screenWidth}dp, expected ${expected}dp",
        )
    }

    /** The design frame's own width: 375 - 16 - 16 is 343. */
    @Test
    @Config(qualifiers = "w375dp-h812dp")
    fun `at the frame's width the content is the frame's 343dp`() = assertFluid(375)

    /** The narrow end of what this app runs on. */
    @Test
    @Config(qualifiers = "w360dp-h800dp")
    fun `on a 360dp phone the gutters are still 16`() = assertFluid(360)

    /**
     * The size that exposed it. Under the old cap this drew a 327dp column
     * with 42dp of nothing down each side.
     */
    @Test
    @Config(qualifiers = "w412dp-h892dp")
    fun `on a 412dp phone the content grows instead of the margins`() = assertFluid(412)
}
