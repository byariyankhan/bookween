package com.bookween.feature.auth

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import com.bookween.core.model.Otp
import com.bookween.core.network.AuthResult
import com.bookween.core.network.AuthSource
import com.bookween.core.network.OtpResult
import com.bookween.core.network.SessionDto
import com.bookween.core.network.SessionResult
import com.bookween.core.session.BookweenSession
import com.bookween.core.session.SessionStore
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import kotlin.test.assertEquals

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class VerifyEmailTest {

    @get:Rule val compose = createComposeRule()

    private class Memory : SessionStore {
        var held: SessionDto? = null
        override fun read() = held
        override fun save(session: SessionDto) { held = session }
        override fun clear() { held = null }
    }

    /** Answers each verify attempt from a script, and records what it was asked. */
    private class Scripted(private val answers: List<OtpResult>) : AuthSource {
        val codes = mutableListOf<String>()
        var sends = 0
        override suspend fun verifyEmail(email: String, otp: String): OtpResult {
            codes += otp
            return answers.getOrElse(codes.size - 1) { answers.last() }
        }
        override suspend fun sendVerificationOtp(email: String): OtpResult { sends += 1; return OtpResult.Done }
        override suspend fun session(token: String) = SessionResult.Failed("not stubbed")
        override suspend fun signOut(token: String) = true
        override suspend fun signUp(name: String, email: String, password: String, dateOfBirth: String, gender: String) =
            AuthResult.Failed("not stubbed")
        override suspend fun signIn(email: String, password: String) = AuthResult.Failed("not stubbed")
        override suspend fun requestPasswordReset(email: String) = OtpResult.Failed("not stubbed")
        override suspend fun checkResetOtp(email: String, otp: String) = OtpResult.Failed("not stubbed")
        override suspend fun resetPassword(email: String, otp: String, password: String) = OtpResult.Failed("not stubbed")
    }

    private fun session(auth: AuthSource) = BookweenSession(Memory(), auth)

    private fun type(code: String) {
        compose.onNodeWithTag(VerifyTags.CODE).performTextInput(code)
        compose.waitForIdle()
    }

    private fun submit() {
        compose.onNodeWithTag(AuthTags.SUBMIT).performScrollTo().performClick()
        compose.waitForIdle()
    }

    @Test
    fun `the screen says what the site says`() {
        compose.setContent {
            VerifyEmailScreen(email = "ariyanfiles@gmail.com", code = "", origin = VerifyOrigin.SIGN_UP)
        }

        compose.onNodeWithText("Check your email").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText(
            "We sent a 7-digit code to ariyanfiles@gmail.com. It is good for five minutes.",
        ).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Verify Email").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Didn't receive the code?").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Back to Sign Up").performScrollTo().assertIsDisplayed()
    }

    /** The standalone page has its own sentence and its own way out. */
    @Test
    fun `the standalone screen says something different, and offers logging out`() {
        compose.setContent {
            VerifyEmailScreen(email = "ariyanfiles@gmail.com", code = "", origin = VerifyOrigin.STANDALONE)
        }

        compose.onNodeWithText(
            "ariyanfiles@gmail.com still needs verifying before you can use Bookween. " +
                "Enter the code we sent, or ask for a new one.",
        ).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Log out").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `there are seven boxes, and they fill as the code is typed`() {
        compose.setContent {
            VerifyEmailScreen(email = "a@b.com", code = "58031", origin = VerifyOrigin.SIGN_UP)
        }

        for (index in 0 until Otp.LENGTH) {
            compose.onNodeWithTag("${VerifyTags.BOX}:$index").assertExists()
        }
        compose.onNodeWithText("5").assertExists()
        compose.onNodeWithText("1").assertExists()
    }

    @Test
    fun `verify is dead until all seven digits are there`() {
        compose.setContent {
            VerifyEmailScreen(email = "a@b.com", code = "580312", origin = VerifyOrigin.SIGN_UP)
        }
        compose.onNodeWithTag(AuthTags.SUBMIT).assertIsNotEnabled()
    }

    @Test
    fun `a full code makes the button live`() {
        compose.setContent {
            VerifyEmailScreen(email = "a@b.com", code = "5803124", origin = VerifyOrigin.SIGN_UP)
        }

        compose.onNodeWithTag(AuthTags.SUBMIT).assertIsEnabled()
    }

    /**
     * The one this whole flow turns on.
     *
     * The fourth wrong try answers 403 TOO_MANY_ATTEMPTS and DISCARDS the
     * stored code; every try after it answers 400 INVALID_OTP again, because
     * there is nothing left to be wrong about. Verified against a real server
     * in verify-otp-contract.mjs.
     *
     * So once the screen has seen a dead code it must STAY on the dead screen.
     * A screen that re-read the latest answer would drop back to "wrong code,
     * try again" and loop a reader forever against a code the server threw
     * away — and this test is that loop, run twice.
     */
    @Test
    fun `once the code is dead the screen does not go back to offering another try`() {
        val auth = Scripted(
            listOf(
                OtpResult.Wrong("Invalid OTP"),
                OtpResult.Dead("Too many attempts"),
                // What the server would say next, if the screen let it be asked.
                OtpResult.Wrong("Invalid OTP"),
            ),
        )
        compose.setContent {
            VerifyEmailRoute(session(auth), "a@b.com", VerifyOrigin.SIGN_UP)
        }

        type("0000000")
        submit()
        compose.onNodeWithTag(VerifyTags.DEAD).assertDoesNotExist()

        // The dead answer.
        compose.onNodeWithTag(VerifyTags.CODE).performTextInput("0000000")
        compose.waitForIdle()
        submit()

        compose.onNodeWithTag(VerifyTags.DEAD).assertExists()
        compose.onNodeWithText("That code no longer works").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Code expired or already used").performScrollTo().assertIsDisplayed()
        // And there is nothing left to type into, so the third scripted answer
        // can never be reached.
        compose.onNodeWithTag(VerifyTags.CODE).assertDoesNotExist()
        assertEquals(2, auth.codes.size, "the screen asked again after the code was gone")
    }

    @Test
    fun `a new code takes the reader back to the boxes`() {
        val auth = Scripted(listOf(OtpResult.Dead("Too many attempts")))
        compose.setContent { VerifyEmailRoute(session(auth), "a@b.com", VerifyOrigin.SIGN_UP) }

        type("0000000")
        submit()
        compose.onNodeWithTag(VerifyTags.DEAD).assertExists()

        compose.onNodeWithTag(AuthTags.SUBMIT).performScrollTo().performClick()
        compose.waitForIdle()

        assertEquals(1, auth.sends)
        compose.onNodeWithTag(VerifyTags.DEAD).assertDoesNotExist()
        compose.onNodeWithTag(VerifyTags.CODE).assertExists()
    }

    /**
     * Opened from sign-up a code has just been sent, so the resend waits a
     * minute. Opened on its own nothing was sent, so it is live at once.
     */
    @Test
    fun `the cooldown depends on where the screen was opened from`() {
        compose.setContent {
            VerifyEmailScreen(
                email = "a@b.com", code = "", origin = VerifyOrigin.SIGN_UP,
                secondsLeft = VerifyOrigin.SIGN_UP.openingCooldown,
            )
        }

        compose.onNodeWithText("Resend available in 01:00").performScrollTo().assertIsDisplayed()
        compose.onNodeWithTag(VerifyTags.RESEND).assertIsNotEnabled()

        assertEquals(0, VerifyOrigin.STANDALONE.openingCooldown)
    }

    @Test
    fun `with no cooldown left the resend is live`() {
        compose.setContent {
            VerifyEmailScreen(email = "a@b.com", code = "", origin = VerifyOrigin.STANDALONE, secondsLeft = 0)
        }

        compose.onNodeWithTag(VerifyTags.COUNTDOWN).assertDoesNotExist()
        compose.onNodeWithTag(VerifyTags.RESEND).assertIsEnabled()
    }
}
