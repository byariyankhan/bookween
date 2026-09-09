package com.bookween.feature.auth

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.bookween.core.model.AuthValidation
import com.bookween.core.model.Otp
import com.bookween.core.network.AuthResult
import com.bookween.core.network.OtpResult
import com.bookween.core.session.BookweenSession
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.ZoneOffset

/**
 * The site's own test for an email that is already registered.
 *
 * A loose word match on the server's prose, not an error code — Better-Auth
 * sends `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` and the web never looks at it.
 * Ported as-is because the CONSEQUENCE is a layout decision: a match puts the
 * message under the email field, and anything else puts it above the button.
 */
private val ALREADY_REGISTERED = Regex("already|registered|exists|exist|duplicate", RegexOption.IGNORE_CASE)

private const val GENERIC_FAILURE = "Something went wrong. Please try again."

/**
 * Sign up, and then verify, without leaving.
 *
 * The verify screen is a STAGE of this route, not a destination of its own,
 * and that is the site's shape rather than a shortcut: sign-up hands back a
 * session immediately, the form's values are never cleared, and "Back to Sign
 * Up" signs that session out and returns to a form still holding everything
 * typed — password included. Pushing a second destination for the code would
 * lose all of it.
 */
@Composable
fun SignUpRoute(
    session: BookweenSession,
    modifier: Modifier = Modifier,
    onSignedIn: () -> Unit = {},
    onLogIn: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var values by remember { mutableStateOf(AuthFormValues()) }
    var errors by remember { mutableStateOf(AuthFormErrors()) }
    var serverError by remember { mutableStateOf<String?>(null) }
    var submitting by remember { mutableStateOf(false) }
    var reveal by remember { mutableStateOf(false) }
    var verifying by remember { mutableStateOf(false) }

    if (verifying) {
        VerifyEmailRoute(
            session = session,
            email = values.email.trim(),
            origin = VerifyOrigin.SIGN_UP,
            modifier = modifier,
            onVerified = onSignedIn,
            onEscape = {
                // Sign out FIRST, then back to the form — the account exists
                // and is unverified, and leaving its session alive would put
                // the reader back on this screen at the next launch.
                scope.launch { session.signOut() }
                verifying = false
            },
        )
        return
    }

    AuthFormScreen(
        mode = AuthMode.SIGN_UP,
        values = values,
        errors = errors,
        modifier = modifier,
        serverError = serverError,
        submitting = submitting,
        revealPassword = reveal,
        onValues = { next ->
            // Typing clears the top-level error unconditionally, and clears a
            // field's own error only for the field that changed.
            serverError = null
            errors = errors.clearedFor(values, next)
            values = next
        },
        onRevealPassword = { reveal = !reveal },
        onSwitchMode = onLogIn,
        onSubmit = {
            val found = validate(values, AuthMode.SIGN_UP)
            errors = found
            if (found.any()) return@AuthFormScreen
            submitting = true
            scope.launch {
                val date = AuthValidation.parseDateOfBirth(values.dateOfBirth)!!
                val result = session.signUp(
                    name = "${values.firstName.trim()} ${values.lastName.trim()}",
                    email = values.email.trim(),
                    password = values.password,
                    dateOfBirth = AuthValidation.dateOfBirthForRequest(date),
                    gender = values.gender,
                )
                submitting = false
                when (result) {
                    is AuthResult.SignedIn -> verifying = true
                    is AuthResult.Rejected ->
                        if (ALREADY_REGISTERED.containsMatchIn(result.message)) {
                            errors = errors.copy(email = result.message)
                        } else {
                            serverError = result.message
                        }
                    is AuthResult.RateLimited -> serverError =
                        "Too many requests — please slow down and try again shortly."
                    // Sign-up creates a session too, so the same refusal can
                    // arrive here. It should not be possible — a new account
                    // is never suspended — but reading it as a generic failure
                    // would hide the one explanation that matters.
                    is AuthResult.Suspended -> serverError = result.message
                    is AuthResult.Offline -> serverError = GENERIC_FAILURE
                    is AuthResult.Failed -> serverError = GENERIC_FAILURE
                }
            }
        },
    )
}

@Composable
fun LogInRoute(
    session: BookweenSession,
    modifier: Modifier = Modifier,
    onSignedIn: () -> Unit = {},
    onSignUp: () -> Unit = {},
    onForgotPassword: () -> Unit = {},
    onSuspended: (reason: String?) -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var values by remember { mutableStateOf(AuthFormValues()) }
    var errors by remember { mutableStateOf(AuthFormErrors()) }
    var serverError by remember { mutableStateOf<String?>(null) }
    var submitting by remember { mutableStateOf(false) }
    var reveal by remember { mutableStateOf(false) }

    AuthFormScreen(
        mode = AuthMode.LOG_IN,
        values = values,
        errors = errors,
        modifier = modifier,
        serverError = serverError,
        submitting = submitting,
        revealPassword = reveal,
        onValues = { next ->
            serverError = null
            errors = errors.clearedFor(values, next)
            values = next
        },
        onRevealPassword = { reveal = !reveal },
        onSwitchMode = onSignUp,
        onForgotPassword = onForgotPassword,
        onSubmit = {
            val found = validate(values, AuthMode.LOG_IN)
            errors = found
            if (found.any()) return@AuthFormScreen
            submitting = true
            scope.launch {
                val result = session.signIn(values.email.trim(), values.password)
                submitting = false
                when (result) {
                    is AuthResult.SignedIn -> onSignedIn()
                    is AuthResult.Rejected -> serverError = result.message
                    // The one refusal that is not a message on this screen.
                    // There is nothing to correct and nothing to try again.
                    is AuthResult.Suspended -> onSuspended(result.reason)
                    is AuthResult.RateLimited -> serverError =
                        "Too many requests — please slow down and try again shortly."
                    is AuthResult.Offline -> serverError = GENERIC_FAILURE
                    is AuthResult.Failed -> serverError = GENERIC_FAILURE
                }
            }
        },
    )
}

/**
 * The code screen, and the state it can never come back from without a new code.
 *
 * `dead` is remembered rather than re-read from each answer, and that is not
 * defensive coding — it is the only correct behaviour. Verified against the
 * real server: the fourth wrong try answers `403 TOO_MANY_ATTEMPTS` and
 * DISCARDS the stored code, and every try after it answers `400 INVALID_OTP`
 * again, because there is no longer a code to be wrong about. A screen that
 * decided from the latest answer alone would drop back to "wrong code, try
 * again" and loop a reader forever. See
 * `apps/web/scripts/verify-otp-contract.mjs`.
 */
@Composable
fun VerifyEmailRoute(
    session: BookweenSession,
    email: String,
    origin: VerifyOrigin,
    modifier: Modifier = Modifier,
    onVerified: () -> Unit = {},
    onEscape: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var code by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var dead by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var sending by remember { mutableStateOf(false) }
    var everSent by remember { mutableStateOf(false) }
    var secondsLeft by remember { mutableIntStateOf(origin.openingCooldown) }

    // One tick a second while the cooldown runs, and nothing at all once it is
    // over — a coroutine that stops rather than a timer that keeps firing.
    LaunchedEffect(secondsLeft) {
        if (secondsLeft > 0) {
            delay(1000)
            secondsLeft -= 1
        }
    }

    if (dead) {
        CodeDeadScreen(
            origin = origin,
            modifier = modifier,
            error = error,
            sending = sending,
            onEscape = onEscape,
            onSendNew = {
                sending = true
                scope.launch {
                    when (val result = session.sendVerificationOtp(email)) {
                        OtpResult.Done -> {
                            sending = false
                            dead = false
                            code = ""
                            error = null
                            everSent = true
                            secondsLeft = Otp.RESEND_SECONDS
                        }
                        else -> {
                            sending = false
                            error = sendFailure(result)
                        }
                    }
                }
            },
        )
        return
    }

    VerifyEmailScreen(
        email = email,
        code = code,
        origin = origin,
        modifier = modifier,
        error = error,
        secondsLeft = secondsLeft,
        // The site's label sticks at "Code resent" for the rest of the screen's
        // life, even once the button is live again. Here it says so only while
        // that is still true — while the cooldown runs — and goes back to the
        // action once the button can be pressed. A live button labelled with a
        // past event is a defect, not a design.
        resendLabel = if (everSent && secondsLeft > 0) "Code resent" else "Resend Code",
        verifying = busy,
        resending = sending,
        onCode = { code = it; error = null },
        onEscape = onEscape,
        onResend = {
            sending = true
            scope.launch {
                when (val result = session.sendVerificationOtp(email)) {
                    OtpResult.Done -> {
                        sending = false
                        everSent = true
                        error = null
                        secondsLeft = Otp.RESEND_SECONDS
                    }
                    else -> {
                        sending = false
                        error = sendFailure(result)
                    }
                }
            }
        },
        onVerify = {
            if (code.length != Otp.LENGTH) {
                error = "Enter all ${Otp.LENGTH} digits."
                return@VerifyEmailScreen
            }
            busy = true
            scope.launch {
                val result = session.verifyEmail(email, code)
                busy = false
                when (result) {
                    OtpResult.Done -> {
                        // Verification changes the USER, not the session, so
                        // the token is kept and the state is re-read.
                        session.refresh()
                        onVerified()
                    }
                    is OtpResult.Dead -> dead = true
                    is OtpResult.Wrong -> error = result.message.ifBlank {
                        "That code didn't work. Please try again."
                    }
                    is OtpResult.RateLimited ->
                        error = "Too many requests — please slow down and try again shortly."
                    is OtpResult.Offline, is OtpResult.Failed ->
                        error = "That code didn't work. Please try again."
                }
            }
        },
    )
}

private fun sendFailure(result: OtpResult): String = when (result) {
    is OtpResult.RateLimited -> "Too many requests — please slow down and try again shortly."
    else -> "We couldn't send a code. Please try again."
}

/**
 * Validation, on submit only.
 *
 * The site does not validate on blur and neither does this: every message
 * appears at once when the button is pressed, and each disappears on the next
 * keystroke in its own field.
 */
internal fun validate(values: AuthFormValues, mode: AuthMode): AuthFormErrors {
    if (mode == AuthMode.LOG_IN) {
        return AuthFormErrors(
            email = AuthValidation.email(values.email),
            password = AuthValidation.signInPassword(values.password),
        )
    }
    return AuthFormErrors(
        firstName = AuthValidation.name(values.firstName, "First name"),
        lastName = AuthValidation.name(values.lastName, "Last name"),
        // UTC, not the device's calendar. The web computes both the birth date
        // and "today" in UTC, and a phone in Dhaka is six hours ahead of it —
        // enough to admit or refuse someone on their thirteenth birthday.
        dateOfBirth = AuthValidation.dateOfBirth(values.dateOfBirth, LocalDate.now(ZoneOffset.UTC)),
        gender = if (values.gender.isEmpty()) "Select your gender." else null,
        email = AuthValidation.email(values.email),
        password = AuthValidation.signUpPassword(values.password),
    )
}

private fun AuthFormErrors.any(): Boolean =
    listOf(firstName, lastName, dateOfBirth, gender, email, password).any { it != null }

/** Clears the message under whichever field just changed, and only that one. */
private fun AuthFormErrors.clearedFor(before: AuthFormValues, after: AuthFormValues) = copy(
    firstName = if (before.firstName != after.firstName) null else firstName,
    lastName = if (before.lastName != after.lastName) null else lastName,
    dateOfBirth = if (before.dateOfBirth != after.dateOfBirth) null else dateOfBirth,
    gender = if (before.gender != after.gender) null else gender,
    email = if (before.email != after.email) null else email,
    password = if (before.password != after.password) null else password,
)
