package com.bookween.feature.auth

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import androidx.compose.ui.test.performScrollTo
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import java.time.LocalDate
import kotlin.test.assertEquals
import kotlin.test.assertNull

/**
 * NATIVE graphics, because these screens are measured as well as read.
 * Robolectric's default mode does not measure text at all — every label comes
 * back the same handful of pixels wide, so a form that overflows its screen
 * looks identical to one that fits, and `assertIsDisplayed` stops meaning
 * anything. See the README.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class AuthFormTest {

    @get:Rule val compose = createComposeRule()

    private val today = LocalDate.of(2026, 9, 9)

    private val complete = AuthFormValues(
        firstName = "আরিয়ান",
        lastName = "খান",
        day = "20", month = "05", year = "1990",
        gender = "male",
        email = "ariyanfiles@gmail.com",
        password = "longenough",
    )

    // ---- the completeness gate, and the bug it has on the web ----

    /**
     * The site computes this from `dateOfBirth.trim().length > 0`, and its
     * date string is `" /  / "` the moment any box has been touched and
     * cleared — never empty. So the Create Account button un-disables with no
     * date entered, and four of its own error strings become unreachable.
     *
     * This asks the three parts instead. The intent is the site's; the
     * arithmetic is not.
     */
    @Test
    fun `an emptied date does not count as a date`() {
        val touchedThenCleared = complete.copy(day = "", month = "", year = "")

        assertEquals(" /  / ", touchedThenCleared.dateOfBirth)
        assertEquals(false, touchedThenCleared.signUpComplete)
        assertEquals(true, complete.signUpComplete)
    }

    @Test
    fun `every field is required before sign-up can be submitted`() {
        for (missing in listOf(
            complete.copy(firstName = ""),
            complete.copy(lastName = ""),
            complete.copy(day = ""),
            complete.copy(month = ""),
            complete.copy(year = ""),
            complete.copy(gender = ""),
            complete.copy(email = ""),
            complete.copy(password = ""),
        )) {
            assertEquals(false, missing.signUpComplete, "accepted a form missing a field")
        }
    }

    @Test
    fun `the sign-up button is dead until the form is complete`() {
        compose.setContent {
            AuthFormScreen(AuthMode.SIGN_UP, AuthFormValues(), AuthFormErrors())
        }

        compose.onNodeWithTag(AuthTags.SUBMIT).assertIsNotEnabled()
    }

    /**
     * Login has no completeness gate on the site, and must not gain one here:
     * its two "enter your…" messages are only reachable because the button is
     * always live.
     */
    @Test
    fun `the log-in button is live from the first frame`() {
        compose.setContent {
            AuthFormScreen(AuthMode.LOG_IN, AuthFormValues(), AuthFormErrors())
        }

        compose.onNodeWithTag(AuthTags.SUBMIT).assertIsEnabled()
    }

    // ---- validation ----

    @Test
    fun `a Bengali name passes sign-up validation`() {
        val errors = validate(complete, AuthMode.SIGN_UP)

        assertNull(errors.firstName)
        assertNull(errors.lastName)
        assertNull(errors.email)
        assertNull(errors.password)
        assertNull(errors.dateOfBirth)
        assertNull(errors.gender)
    }

    @Test
    fun `log-in asks only for an email and a password, never for a length`() {
        val errors = validate(AuthFormValues(email = "a@b.com", password = "x"), AuthMode.LOG_IN)

        assertNull(errors.password, "login must not impose the 8-character rule")
        assertNull(errors.email)
        // Sign-up's own fields are not asked about at all on this mode.
        assertNull(errors.firstName)
        assertNull(errors.dateOfBirth)
    }

    @Test
    fun `an empty log-in password asks for one`() {
        assertEquals(
            "Enter your password.",
            validate(AuthFormValues(email = "a@b.com"), AuthMode.LOG_IN).password,
        )
    }

    // ---- what a reader sees ----

    @Test
    fun `sign-up shows the site's own words`() {
        compose.setContent { AuthFormScreen(AuthMode.SIGN_UP, complete, AuthFormErrors()) }

        compose.onNodeWithText("Get started on Bookween").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(
            "Create an account to connect with readers, writers and communities " +
                "who share your literary interests.",
        ).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Create Account").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Already have an account?").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `log-in shows the site's own words, and offers the reset`() {
        compose.setContent { AuthFormScreen(AuthMode.LOG_IN, AuthFormValues(), AuthFormErrors()) }

        compose.onNodeWithText("Welcome back").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Log in to continue reading and writing.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Forgot password?").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Don't have an account?").performScrollTo().assertIsDisplayed()
    }

    /**
     * Three words for one field, and the site disagrees with itself: the label
     * reads "Surname", the placeholder "Last name", and every error message
     * "Last name". Carried through rather than tidied — unifying them would be
     * changing the product, not porting it.
     */
    @Test
    fun `the surname field keeps all three of the site's words`() {
        compose.setContent {
            AuthFormScreen(
                AuthMode.SIGN_UP, AuthFormValues(),
                AuthFormErrors(lastName = "Last name must be at least 2 letters."),
            )
        }

        compose.onNodeWithText("Surname").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Last name").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Last name must be at least 2 letters.").performScrollTo().assertIsDisplayed()
    }

    /** The reset link is login's, and the terms line is sign-up's. */
    @Test
    fun `forgot-password is not on sign-up`() {
        compose.setContent { AuthFormScreen(AuthMode.SIGN_UP, AuthFormValues(), AuthFormErrors()) }

        compose.onNodeWithTag(AuthFormTags.FORGOT).assertDoesNotExist()
        compose.onNodeWithText(
            "By creating an account, you agree to our Terms of Service and Privacy Policy",
        ).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `the date boxes take digits only, and only as many as they hold`() {
        var values = AuthFormValues()
        compose.setContent {
            AuthFormScreen(AuthMode.SIGN_UP, values, AuthFormErrors(), onValues = { values = it })
        }

        compose.onNodeWithTag(AuthFormTags.DAY).performTextInput("2x0")
        compose.waitForIdle()
        assertEquals("20", values.day)

        compose.onNodeWithTag(AuthFormTags.YEAR).performTextInput("199012")
        compose.waitForIdle()
        assertEquals("1990", values.year)
    }

    @Test
    fun `the password is hidden until the reveal is tapped`() {
        var revealed = false
        compose.setContent {
            AuthFormScreen(
                AuthMode.LOG_IN, AuthFormValues(password = "secret"), AuthFormErrors(),
                revealPassword = revealed,
                onRevealPassword = { revealed = !revealed },
            )
        }

        compose.onNodeWithText("Show").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(AuthFormTags.REVEAL).performClick()
        compose.waitForIdle()
        assertEquals(true, revealed)
    }
}
