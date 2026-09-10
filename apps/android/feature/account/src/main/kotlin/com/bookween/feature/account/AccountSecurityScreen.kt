package com.bookween.feature.account

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.bookween.core.design.AccentAction
import com.bookween.core.design.BookweenField
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.OtpField
import com.bookween.core.design.PrimaryButton
import com.bookween.core.model.Otp
import com.bookween.tokens.BookweenPalette

/** Which half of the email change the reader is in. */
enum class EmailStage { REQUEST, VERIFY, DONE }

/** Everything the account screen is holding. */
data class AccountSecurityState(
    val currentEmail: String = "",
    val stage: EmailStage = EmailStage.REQUEST,
    val newEmail: String = "",
    val emailPassword: String = "",
    val code: String = "",
    val emailBusy: Boolean = false,
    val emailError: String? = null,
    val currentPassword: String = "",
    val newPassword: String = "",
    val confirmPassword: String = "",
    val passwordBusy: Boolean = false,
    val passwordError: String? = null,
    val passwordChanged: Boolean = false,
)

/**
 * Email and password — `/settings/account`.
 *
 * Changing the address is two steps because it is one decision: the current
 * password, which a stolen session cannot supply, and then a code sent to the
 * NEW address, which proves that inbox is reachable. The address being left is
 * told afterwards and asked for nothing.
 *
 * Deleting the account is deliberately NOT here. It lives at the bottom of
 * Data & Privacy, which is where the site puts it and where someone looks for
 * it: deleting is the last of the data controls, not a setting beside your
 * password.
 */
@Composable
fun AccountSecurityScreen(
    state: AccountSecurityState,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onNewEmail: (String) -> Unit = {},
    onEmailPassword: (String) -> Unit = {},
    onSendCode: () -> Unit = {},
    onCode: (String) -> Unit = {},
    onVerify: () -> Unit = {},
    onUseAnotherAddress: () -> Unit = {},
    onCurrentPassword: (String) -> Unit = {},
    onNewPassword: (String) -> Unit = {},
    onConfirmPassword: (String) -> Unit = {},
    onChangePassword: () -> Unit = {},
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BookweenPalette.canvas)
            .testTag(AccountTags.SECURITY),
    ) {
        AccountHeader("Account", onBack)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .imePadding()
                .padding(horizontal = 16.dp)
                .padding(top = 16.dp, bottom = 32.dp)
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            BookweenLabel("Change email", 15, BookweenPalette.text, FontWeight.W600)

            when (state.stage) {
                EmailStage.REQUEST -> {
                    BookweenLabel(
                        if (state.currentEmail.isNotBlank()) {
                            "This account uses ${state.currentEmail}. Enter your password and " +
                                "the new address — we'll send a code there to confirm it."
                        } else {
                            "Enter your password and the new address — we'll send a code " +
                                "there to confirm it."
                        },
                        13, BookweenPalette.textMuted, lineHeight = 20,
                    )
                    BookweenField(
                        label = "New email address",
                        value = state.newEmail,
                        onValueChange = onNewEmail,
                        keyboardType = KeyboardType.Email,
                        tag = AccountTags.EMAIL_NEW,
                    )
                    BookweenField(
                        label = "Current password",
                        value = state.emailPassword,
                        onValueChange = onEmailPassword,
                        secret = true,
                        tag = AccountTags.EMAIL_PASSWORD,
                    )
                    state.emailError?.let { Failure(it) }
                    PrimaryButton(
                        label = "Send code",
                        busyLabel = "Sending…",
                        busy = state.emailBusy,
                        enabled = looksLikeEmail(state.newEmail) &&
                            !state.newEmail.trim().equals(state.currentEmail, ignoreCase = true) &&
                            state.emailPassword.isNotEmpty(),
                        onClick = onSendCode,
                        tag = AccountTags.EMAIL_SEND,
                    )
                }

                EmailStage.VERIFY -> {
                    BookweenLabel("Enter the code we sent", 14, BookweenPalette.text, FontWeight.W600)
                    // Deliberately not "we sent a code to X" as a fact — the
                    // request answers the same whether or not the address was
                    // usable, so that this cannot be used to ask the site who
                    // already has an account.
                    BookweenLabel(
                        "If ${state.newEmail.trim()} can be used, a ${Otp.LENGTH}-digit code " +
                            "is on its way there. It expires in 15 minutes.",
                        13, BookweenPalette.textMuted, lineHeight = 20,
                    )
                    OtpField(
                        code = state.code,
                        onCode = onCode,
                        invalid = state.emailError != null,
                        disabled = state.emailBusy,
                        label = "Code sent to your new address",
                        tag = AccountTags.EMAIL_CODE,
                    )
                    state.emailError?.let { Failure(it) }
                    PrimaryButton(
                        label = "Change email",
                        busyLabel = "Checking…",
                        busy = state.emailBusy,
                        enabled = state.code.length == Otp.LENGTH,
                        onClick = onVerify,
                        tag = AccountTags.EMAIL_VERIFY,
                    )
                    AccentAction("Use a different address", onClick = onUseAnotherAddress)
                }

                EmailStage.DONE -> {
                    Column(
                        modifier = Modifier.testTag(AccountTags.EMAIL_DONE),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        BookweenLabel(
                            "Your email address has been changed",
                            14, BookweenPalette.text, FontWeight.W600,
                        )
                        BookweenLabel(
                            "The account now uses ${state.newEmail.trim()}. We sent a notice " +
                                "to your old address so it knows — it doesn't need to do " +
                                "anything. Anything signed in elsewhere has been signed out.",
                            13, BookweenPalette.textMuted, lineHeight = 20,
                        )
                    }
                }
            }

            Rule()

            BookweenLabel("Change password", 15, BookweenPalette.text, FontWeight.W600)
            BookweenLabel(
                "Changing your password signs you out everywhere else.",
                13, BookweenPalette.textMuted, lineHeight = 20,
            )
            BookweenField(
                label = "Current password",
                value = state.currentPassword,
                onValueChange = onCurrentPassword,
                secret = true,
                tag = AccountTags.PASSWORD_CURRENT,
            )
            BookweenField(
                label = "New password (min 8 characters)",
                value = state.newPassword,
                onValueChange = onNewPassword,
                secret = true,
                tag = AccountTags.PASSWORD_NEW,
            )
            BookweenField(
                label = "Confirm new password",
                value = state.confirmPassword,
                onValueChange = onConfirmPassword,
                secret = true,
                error = if (
                    state.confirmPassword.isNotEmpty() &&
                    state.newPassword != state.confirmPassword
                ) {
                    "Passwords don't match."
                } else {
                    null
                },
                tag = AccountTags.PASSWORD_CONFIRM,
            )
            state.passwordError?.let { Failure(it) }
            if (state.passwordChanged) {
                BookweenLabel(
                    "Password changed. You're signed out everywhere else.",
                    12, BookweenPalette.online, lineHeight = 18,
                    modifier = Modifier.testTag(AccountTags.SECURITY_DONE),
                )
            }
            PrimaryButton(
                label = "Change password",
                busyLabel = "Changing…",
                busy = state.passwordBusy,
                // The site's own three conditions, and the server's minimum.
                enabled = state.currentPassword.isNotEmpty() &&
                    state.newPassword.length >= MIN_PASSWORD &&
                    state.newPassword == state.confirmPassword,
                onClick = onChangePassword,
                tag = AccountTags.PASSWORD_SAVE,
            )
        }
    }
}

@Composable
private fun Failure(message: String) {
    BookweenLabel(
        message, 13, BookweenPalette.error, lineHeight = 19,
        modifier = Modifier.testTag(AccountTags.SECURITY_ERROR),
    )
}

@Composable
private fun Rule() {
    Box(Modifier.fillMaxWidth().height(1.dp).background(BookweenPalette.border))
}

/** Better-Auth's own minimum, and the site's label. */
internal const val MIN_PASSWORD = 8

/**
 * The site's own check, character for character: something, an @, something
 * with a dot in it. It decides whether a BUTTON is live, never whether an
 * address is real — the server does that, and answers if it is not.
 */
internal fun looksLikeEmail(value: String): Boolean =
    Regex("""^[^@\s]+@[^@\s]+\.[^@\s]+$""").matches(value.trim())
