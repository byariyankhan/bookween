package com.bookween.feature.auth

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class SuspendedTest {

    @get:Rule val compose = createComposeRule()

    @Test
    fun `it says what the page says`() {
        compose.setContent { SuspendedScreen(reason = "Repeated plagiarism after a warning.") }

        compose.onNodeWithText("Your account is suspended").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Repeated plagiarism after a warning.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(
            "If you believe this was a mistake, contact us through Help & Support and we'll review it.",
        ).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Help & Support").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Log out").performScrollTo().assertIsDisplayed()
    }

    /**
     * The date clause is a whole clause that disappears, and the sentence has
     * to read without it — the site's own shape, and the kind of thing that
     * ships as "suspended (since )." when it is assembled carelessly.
     */
    @Test
    fun `the date clause is present when there is a date and absent when there is not`() {
        compose.setContent { SuspendedScreen(since = "September 1, 2026") }

        compose.onNodeWithText(
            "This account can't be used while it's suspended (since September 1, 2026).",
        ).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `without a date the sentence still reads`() {
        compose.setContent { SuspendedScreen() }

        compose.onNodeWithText("This account can't be used while it's suspended.")
            .performScrollTo().assertIsDisplayed()
    }

    /**
     * Staff record a reason or they do not. An empty panel with a border round
     * it says nothing and looks like a fault.
     */
    @Test
    fun `no reason means no panel, not an empty one`() {
        compose.setContent { SuspendedScreen(reason = null) }
        compose.onNodeWithTag(SuspendedTags.REASON).assertDoesNotExist()

        compose.onNodeWithText("Your account is suspended").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `a blank reason is no reason`() {
        compose.setContent { SuspendedScreen(reason = "   ") }

        compose.onNodeWithTag(SuspendedTags.REASON).assertDoesNotExist()
    }

    @Test
    fun `both ways out are wired`() {
        var help = 0
        var signedOut = 0
        compose.setContent {
            SuspendedScreen(onHelp = { help += 1 }, onSignOut = { signedOut += 1 })
        }

        compose.onNodeWithTag(SuspendedTags.HELP).performScrollTo().performClick()
        compose.onNodeWithTag(SuspendedTags.SIGN_OUT).performScrollTo().performClick()
        compose.waitForIdle()

        assertEquals(1, help)
        assertEquals(1, signedOut)
    }
}
