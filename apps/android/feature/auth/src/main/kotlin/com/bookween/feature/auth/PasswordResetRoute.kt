package com.bookween.feature.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.bookween.core.design.AccentAction
import com.bookween.core.design.BookweenField
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.model.AuthValidation
import com.bookween.core.model.Otp
import com.bookween.core.network.OtpResult
import com.bookween.core.session.BookweenSession
import com.bookween.tokens.BookweenPalette
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

object ResetTags {
    const val EMAIL = "reset:email"
    const val PASSWORD = "reset:password"
    const val CONFIRM = "reset:confirm"
    const val ERROR = "reset:error"
    const val DIFFERENT_EMAIL = "reset:different-email"
    const val BACK_TO_LOGIN = "reset:back-to-login"
    const val RULE = "reset:rule"
}

/** Which of the reset flow's four steps is showing. */
private enum class ResetStep { EMAIL, CODE, PASSWORD, DONE }

/**
 * The whole password reset, at one address.
 *
 * Four steps and an overlay, all at `/forgot-password` — the site's shape, and
 * a deliberate one: the code and the email have to survive the move from
 * "check this code" to "choose a password", and a stack of destinations would
 * either lose them or have to carry a live reset code through a back stack.
 *
 * The dead-code state is checked BEFORE the step, so it can replace either of
 * the two middle steps; recovering from it always returns to the code step,
 * never to the password step, because the code it would have used is gone.
 */
@Composable
fun PasswordResetRoute(
    session: BookweenSession,
    modifier: Modifier = Modifier,
    onDone: () -> Unit = {},
    onBackToLogIn: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var step by remember { mutableStateOf(ResetStep.EMAIL) }
    var dead by remember { mutableStateOf(false) }
    var email by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var secondsLeft by remember { mutableIntStateOf(0) }
    var reveal by remember { mutableStateOf(false) }

    LaunchedEffect(secondsLeft) {
        if (secondsLeft > 0) { delay(1000); secondsLeft -= 1 }
    }

    fun send(onSent: () -> Unit) {
        busy = true
        scope.launch {
            val result = session.requestPasswordReset(email.trim())
            busy = false
            if (result == OtpResult.Done) {
                error = null
                code = ""
                secondsLeft = Otp.RESEND_SECONDS
                onSent()
            } else {
                error = "Could not send the code. Try again."
            }
        }
    }

    if (dead) {
        CodeDeadScreen(
            origin = VerifyOrigin.STANDALONE,
            modifier = modifier,
            subtitle = "Reset codes last five minutes, and stop working after three wrong tries. " +
                "Send yourself a new one and it will arrive in a moment.",
            cardTitle = "Code expired or already used",
            cardBody = "Nothing has changed on your account, and your old password still works.",
            error = error,
            sending = busy,
            onSendNew = { send { dead = false; step = ResetStep.CODE } },
            onEscape = onBackToLogIn,
        )
        return
    }

    when (step) {
        ResetStep.EMAIL -> AuthShell(
            heading = "Forgot your password?",
            subtitle = {
                AuthSubtitle("Enter the email on your account and we'll send you a code to set a new password.")
            },
            modifier = modifier,
            footer = { AccentAction("Back to log in", onBackToLogIn, tag = ResetTags.BACK_TO_LOGIN) },
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                BookweenField(
                    label = "Email",
                    value = email,
                    onValueChange = { email = it; error = null },
                    placeholder = "you@example.com",
                    error = error,
                    keyboardType = KeyboardType.Email,
                    imeAction = ImeAction.Done,
                    tag = ResetTags.EMAIL,
                )
                PrimaryButton(
                    label = "Send Code",
                    busy = busy,
                    busyLabel = "Sending…",
                    tag = AuthTags.SUBMIT,
                    onClick = {
                        val invalid = AuthValidation.email(email)
                        if (invalid != null) { error = invalid; return@PrimaryButton }
                        // The server answers 200 whether or not the address has
                        // an account — that is what stops this form being an
                        // account-existence oracle, verified against a real
                        // server. So this always goes on to the code step; an
                        // app that said "no such account" would leak what the
                        // web deliberately hides.
                        send { step = ResetStep.CODE }
                    },
                )
            }
        }

        ResetStep.CODE -> AuthShell(
            heading = "Enter your reset code",
            subtitle = { AuthSubtitle("We sent a 7-digit code to ", email.trim(), ". It is good for five minutes.") },
            modifier = modifier,
            footer = {
                AccentAction("Use a different email", { step = ResetStep.EMAIL; error = null }, tag = ResetTags.DIFFERENT_EMAIL)
            },
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                BookweenField(
                    label = "Password reset code",
                    value = code,
                    onValueChange = { code = Otp.normalize(it); error = null },
                    error = error,
                    keyboardType = KeyboardType.NumberPassword,
                    imeAction = ImeAction.Done,
                    tag = VerifyTags.CODE,
                )
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        BookweenLabel("Didn't receive the code?", 13, BookweenPalette.textMuted)
                        AccentAction(
                            "Resend Code",
                            { send { } },
                            enabled = secondsLeft <= 0 && !busy,
                            tag = VerifyTags.RESEND,
                        )
                    }
                    if (secondsLeft > 0) {
                        BookweenLabel(
                            "Resend available in ${Otp.countdown(secondsLeft)}",
                            12, BookweenPalette.textMuted,
                            modifier = Modifier.testTag(VerifyTags.COUNTDOWN),
                        )
                    }
                }
                PrimaryButton(
                    label = "Verify Code",
                    busy = busy,
                    busyLabel = "Checking…",
                    enabled = code.length == Otp.LENGTH,
                    tag = AuthTags.SUBMIT,
                    onClick = {
                        if (code.length != Otp.LENGTH) {
                            error = "Enter all ${Otp.LENGTH} digits."
                            return@PrimaryButton
                        }
                        busy = true
                        scope.launch {
                            val result = session.checkResetOtp(email.trim(), code)
                            busy = false
                            when (result) {
                                // Checking does NOT consume the code — verified
                                // against a real server, and the only reason
                                // the next step can use it.
                                OtpResult.Done -> { error = null; step = ResetStep.PASSWORD }
                                is OtpResult.Dead -> dead = true
                                else -> error = "That code did not work."
                            }
                        }
                    },
                )
            }
        }

        ResetStep.PASSWORD -> AuthShell(
            heading = "Choose a new password",
            subtitle = { AuthSubtitle("Pick something you have not used on Bookween before.") },
            modifier = modifier,
            footer = { AccentAction("Back to log in", onBackToLogIn, tag = ResetTags.BACK_TO_LOGIN) },
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                BookweenField(
                    label = "New password",
                    value = password,
                    onValueChange = { password = it; error = null },
                    placeholder = "Enter a new password",
                    keyboardType = KeyboardType.Password,
                    secret = !reveal,
                    tag = ResetTags.PASSWORD,
                    trailing = { AccentAction(if (reveal) "Hide" else "Show", { reveal = !reveal }) },
                )
                PasswordRules(password)
                BookweenField(
                    label = "Confirm password",
                    value = confirm,
                    onValueChange = { confirm = it; error = null },
                    placeholder = "Enter it again",
                    error = error,
                    keyboardType = KeyboardType.Password,
                    imeAction = ImeAction.Done,
                    secret = !reveal,
                    tag = ResetTags.CONFIRM,
                )
                PrimaryButton(
                    label = "Reset Password",
                    busy = busy,
                    busyLabel = "Saving…",
                    tag = AuthTags.SUBMIT,
                    onClick = {
                        val failing = PasswordRule.entries.firstOrNull { !it.met(password) }
                        if (failing != null) { error = "Password needs: ${failing.shortfall}"; return@PrimaryButton }
                        if (password != confirm) { error = "Both passwords must match."; return@PrimaryButton }
                        busy = true
                        scope.launch {
                            val result = session.resetPassword(email.trim(), code, password)
                            busy = false
                            when (result) {
                                OtpResult.Done -> { error = null; step = ResetStep.DONE }
                                is OtpResult.Dead -> dead = true
                                else -> error = "Could not reset the password."
                            }
                        }
                    },
                )
            }
        }

        ResetStep.DONE -> AuthShell(
            heading = "Password updated",
            subtitle = {
                AuthSubtitle(
                    "Your password has been changed. Everywhere you were signed in has been signed out, " +
                        "so use the new password from here.",
                )
            },
            modifier = modifier,
        ) {
            PrimaryButton("Back to Log In", onDone, tag = AuthTags.SUBMIT)
        }
    }
}

/**
 * The three rules, shown as they are met.
 *
 * The site lists them live under the field — a reader should know what is
 * wanted before pressing the button, not after.
 */
internal enum class PasswordRule(val label: String, val shortfall: String) {
    LENGTH("At least 8 characters", "at least 8 characters."),
    LETTER("One letter", "one letter."),
    NUMBER("One number", "one number.");

    fun met(password: String): Boolean = when (this) {
        LENGTH -> password.length >= AuthValidation.MINIMUM_PASSWORD_LENGTH
        LETTER -> password.any { it.isLetter() }
        // ASCII, like the server. A Bengali numeral is a digit to Kotlin and
        // not to the rule this mirrors.
        NUMBER -> password.any { it in '0'..'9' }
    }
}

@Composable
private fun PasswordRules(password: String) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.testTag(ResetTags.RULE)) {
        BookweenLabel("Your password needs", 12, BookweenPalette.textMuted)
        for (rule in PasswordRule.entries) {
            val met = rule.met(password)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                BookweenLabel(if (met) "✓" else "○", 12, if (met) BookweenPalette.accent else BookweenPalette.textMuted)
                BookweenLabel(rule.label, 12, if (met) BookweenPalette.text else BookweenPalette.textMuted)
            }
        }
    }
}
