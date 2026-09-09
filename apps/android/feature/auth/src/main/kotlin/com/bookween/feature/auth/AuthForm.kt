package com.bookween.feature.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.bookween.core.design.AccentAction
import com.bookween.core.design.BookweenChip
import com.bookween.core.design.BookweenField
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.FieldError
import com.bookween.core.design.FieldLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.core.model.AuthValidation
import com.bookween.tokens.BookweenPalette

/** Sign up, or log in. One screen with two modes, as on the site. */
enum class AuthMode { SIGN_UP, LOG_IN }

/**
 * Everything the form holds. One object so the whole thing round-trips through
 * a stage change without being rebuilt — which is what makes "Back to Sign Up"
 * return to a POPULATED form, password and all, exactly as the web does.
 */
data class AuthFormValues(
    val firstName: String = "",
    val lastName: String = "",
    val day: String = "",
    val month: String = "",
    val year: String = "",
    val gender: String = "",
    val email: String = "",
    val password: String = "",
) {
    /** The `DD / MM / YYYY` string the validator parses. */
    val dateOfBirth: String get() = "$day / $month / $year"

    /**
     * Whether the Create Account button is live.
     *
     * The site computes this from `dateOfBirth.trim().length > 0`, and that
     * string is `" /  / "` once any date box has been touched and cleared —
     * never empty, so the button un-disables with no date entered. This asks
     * the three parts instead. One of the three places the port does not copy
     * the site (README, "Porting a screen"), and every one of them is a site
     * BUG rather than a design choice — the web bug is worth fixing there too.
     */
    val signUpComplete: Boolean
        get() = firstName.isNotBlank() && lastName.isNotBlank() &&
            day.isNotBlank() && month.isNotBlank() && year.isNotBlank() &&
            gender.isNotEmpty() && email.isNotBlank() && password.isNotEmpty()
}

/** Which field each message belongs under. */
data class AuthFormErrors(
    val firstName: String? = null,
    val lastName: String? = null,
    val dateOfBirth: String? = null,
    val gender: String? = null,
    val email: String? = null,
    val password: String? = null,
)

object AuthFormTags {
    const val FIRST_NAME = "auth:first-name"
    const val LAST_NAME = "auth:last-name"
    const val DAY = "auth:day"
    const val MONTH = "auth:month"
    const val YEAR = "auth:year"
    const val DOB_ERROR = "auth:dob-error"
    const val GENDER = "auth:gender"
    const val EMAIL = "auth:email"
    const val PASSWORD = "auth:password"
    const val REVEAL = "auth:reveal"
    const val FORGOT = "auth:forgot"
    const val SWITCH = "auth:switch"
}

@Composable
fun AuthFormScreen(
    mode: AuthMode,
    values: AuthFormValues,
    errors: AuthFormErrors,
    modifier: Modifier = Modifier,
    serverError: String? = null,
    submitting: Boolean = false,
    revealPassword: Boolean = false,
    onValues: (AuthFormValues) -> Unit = {},
    onRevealPassword: () -> Unit = {},
    onSubmit: () -> Unit = {},
    onForgotPassword: () -> Unit = {},
    onSwitchMode: () -> Unit = {},
) {
    val signUp = mode == AuthMode.SIGN_UP

    AuthShell(
        heading = if (signUp) "Get started on Bookween" else "Welcome back",
        subtitle = {
            AuthSubtitle(
                if (signUp) {
                    "Create an account to connect with readers, writers and communities who share your literary interests."
                } else {
                    "Log in to continue reading and writing."
                },
            )
        },
        modifier = modifier,
        footer = {
            BookweenLabel(
                if (signUp) "Already have an account?" else "Don't have an account?",
                14, BookweenPalette.textMuted,
            )
            AccentAction(
                if (signUp) "Log in" else "Sign up",
                onSwitchMode, size = 14, tag = AuthFormTags.SWITCH,
            )
        },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            if (signUp) {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    BookweenField(
                        // The site's label reads "Surname" while its
                        // placeholder and every one of its error messages say
                        // "Last name". Three words for one field, and they are
                        // carried through rather than tidied: they disagree in
                        // the source, and a port that unifies them is a port
                        // that has changed the product.
                        label = "First name",
                        value = values.firstName,
                        onValueChange = { onValues(values.copy(firstName = it)) },
                        placeholder = "First name",
                        error = errors.firstName,
                        tag = AuthFormTags.FIRST_NAME,
                        modifier = Modifier.weight(1f),
                    )
                    BookweenField(
                        label = "Surname",
                        value = values.lastName,
                        onValueChange = { onValues(values.copy(lastName = it)) },
                        placeholder = "Last name",
                        error = errors.lastName,
                        tag = AuthFormTags.LAST_NAME,
                        modifier = Modifier.weight(1f),
                    )
                }

                DateOfBirth(values, errors.dateOfBirth, onValues)
                Gender(values.gender, errors.gender) { onValues(values.copy(gender = it)) }
            }

            BookweenField(
                label = "Email",
                value = values.email,
                onValueChange = { onValues(values.copy(email = it)) },
                placeholder = "you@example.com",
                error = errors.email,
                keyboardType = KeyboardType.Email,
                tag = AuthFormTags.EMAIL,
            )

            BookweenField(
                label = "Password",
                value = values.password,
                onValueChange = { onValues(values.copy(password = it)) },
                placeholder = if (signUp) "Create a password" else "Enter your password",
                error = errors.password,
                keyboardType = KeyboardType.Password,
                imeAction = ImeAction.Done,
                secret = !revealPassword,
                tag = AuthFormTags.PASSWORD,
                // Login only, and beside the label rather than under the box —
                // the site passes it as the label row's accessory.
                labelAccessory = if (signUp) null else {
                    { AccentAction("Forgot password?", onForgotPassword, tag = AuthFormTags.FORGOT) }
                },
                trailing = {
                    AccentAction(
                        if (revealPassword) "Hide" else "Show",
                        onRevealPassword,
                        size = 13,
                        tag = AuthFormTags.REVEAL,
                    )
                },
            )

            if (serverError != null) {
                BookweenLabel(
                    serverError, 14, BookweenPalette.error, FontWeight.W400,
                    Modifier.testTag(AuthTags.SERVER_ERROR), lineHeight = 20,
                )
            }

            PrimaryButton(
                label = if (signUp) "Create Account" else "Log In",
                onClick = onSubmit,
                // Login has no completeness gate on the site, and neither has
                // this: its two "enter your…" messages are reachable there and
                // must stay reachable here.
                enabled = !signUp || values.signUpComplete,
                busy = submitting,
                busyLabel = "Please wait…",
                tag = AuthTags.SUBMIT,
            )

            if (signUp) {
                BookweenLabel(
                    "By creating an account, you agree to our Terms of Service and Privacy Policy",
                    12, BookweenPalette.textMuted, lineHeight = 20,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}

/**
 * Three boxes: day, month, year — in that order, which is the order the
 * validator parses.
 */
@Composable
private fun DateOfBirth(
    values: AuthFormValues,
    error: String?,
    onValues: (AuthFormValues) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        FieldLabel("Date of birth")
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            DatePart("Day", values.day, 2, error != null, AuthFormTags.DAY, Modifier.weight(1f)) {
                onValues(values.copy(day = it))
            }
            DatePart("Month", values.month, 2, error != null, AuthFormTags.MONTH, Modifier.weight(1f)) {
                onValues(values.copy(month = it))
            }
            DatePart("Year", values.year, 4, error != null, AuthFormTags.YEAR, Modifier.weight(1f)) {
                onValues(values.copy(year = it))
            }
        }
        FieldError(error, tag = AuthFormTags.DOB_ERROR)
    }
}

@Composable
private fun DatePart(
    placeholder: String,
    value: String,
    digits: Int,
    invalid: Boolean,
    tag: String,
    modifier: Modifier,
    onChange: (String) -> Unit,
) {
    Column(modifier = modifier) {
        com.bookween.core.design.FieldBox(
            value = value,
            // Digits only, capped — the same strip-and-slice the site does on
            // every keystroke. No auto-advance between boxes, because the site
            // has none and inventing one changes how the screen feels to type
            // into.
            onValueChange = { onChange(it.filter { c -> c in '0'..'9' }.take(digits)) },
            placeholder = placeholder,
            invalid = invalid,
            keyboardType = KeyboardType.Number,
            tag = tag,
        )
    }
}

/**
 * Gender.
 *
 * The site uses a native `<select>` whose placeholder option stays in the list,
 * disabled. On a phone that is a set of choices, not a dropdown worth opening
 * for four items — so they are the same pills the onboarding steps use, with
 * the same wire values. The question, the options and the order are the site's;
 * only the control is the platform's.
 */
@Composable
private fun Gender(selected: String, error: String?, onSelect: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        FieldLabel("Gender")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            for ((value, label) in AuthValidation.GENDERS.take(3)) {
                BookweenChip(
                    label = label,
                    selected = selected == value,
                    onClick = { onSelect(value) },
                    tag = "${AuthFormTags.GENDER}:$value",
                )
            }
        }
        val (value, label) = AuthValidation.GENDERS.last()
        BookweenChip(
            label = label,
            selected = selected == value,
            onClick = { onSelect(value) },
            tag = "${AuthFormTags.GENDER}:$value",
        )
        FieldError(error)
    }
}
