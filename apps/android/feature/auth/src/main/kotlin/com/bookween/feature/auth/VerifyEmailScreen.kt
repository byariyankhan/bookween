package com.bookween.feature.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.AccentAction
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.ErrorCard
import com.bookween.core.design.OtpField
import com.bookween.core.design.PrimaryButton
import com.bookween.core.model.Otp
import com.bookween.tokens.BookweenPalette

object VerifyTags {
    const val CODE = "verify:code"
    const val BOX = "verify:box"
    const val ERROR = "verify:error"
    const val RESEND = "verify:resend"
    const val COUNTDOWN = "verify:countdown"
    const val ESCAPE = "verify:escape"
    const val DEAD = "verify:dead"
}

/**
 * Where the verify screen was opened from.
 *
 * The site renders the same component two ways and the differences are real:
 * from sign-up it appears in place with a 60-second cooldown already running
 * (a code has just been sent) and its escape hatch reads "Back to Sign Up";
 * at `/verify-email` it starts with no cooldown, because nothing was sent to
 * open it, and the escape reads "Log out".
 */
enum class VerifyOrigin(val escapeLabel: String, val openingCooldown: Int) {
    SIGN_UP("Back to Sign Up", Otp.RESEND_SECONDS),
    STANDALONE("Log out", 0),
}

@Composable
fun VerifyEmailScreen(
    email: String,
    code: String,
    origin: VerifyOrigin,
    modifier: Modifier = Modifier,
    error: String? = null,
    secondsLeft: Int = 0,
    resendLabel: String = "Resend Code",
    verifying: Boolean = false,
    resending: Boolean = false,
    onCode: (String) -> Unit = {},
    onVerify: () -> Unit = {},
    onResend: () -> Unit = {},
    onEscape: () -> Unit = {},
) {
    AuthShell(
        heading = "Check your email",
        subtitle = {
            if (origin == VerifyOrigin.SIGN_UP) {
                AuthSubtitle("We sent a 7-digit code to ", email, ". It is good for five minutes.")
            } else {
                AuthSubtitle(
                    "", email,
                    " still needs verifying before you can use Bookween. Enter the code we sent, or ask for a new one.",
                )
            }
        },
        modifier = modifier,
        footer = { AccentAction(origin.escapeLabel, onEscape, tag = VerifyTags.ESCAPE) },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            OtpField(
                code = code,
                onCode = onCode,
                invalid = error != null,
                disabled = verifying,
                tag = VerifyTags.CODE,
                boxTag = { "${VerifyTags.BOX}:$it" },
            )

            if (error != null) {
                BookweenLabel(
                    error, 12, BookweenPalette.error,
                    modifier = Modifier.fillMaxWidth().testTag(VerifyTags.ERROR),
                    align = TextAlign.Center,
                )
            }

            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    BookweenLabel("Didn't receive the code?", 13, BookweenPalette.textMuted)
                    AccentAction(
                        if (resending) "Sending…" else resendLabel,
                        onResend,
                        // Dead while the cooldown runs AND while anything else
                        // is in flight — including a verify. Two requests for
                        // the same code racing each other is how a reader ends
                        // up typing one the server has already replaced.
                        enabled = secondsLeft <= 0 && !resending && !verifying,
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
                label = "Verify Email",
                onClick = onVerify,
                enabled = code.length == Otp.LENGTH,
                busy = verifying,
                busyLabel = "Verifying…",
                tag = AuthTags.SUBMIT,
            )
        }
    }
}

/**
 * The code no longer works.
 *
 * A separate screen, not an inline error, and that is the site's decision: the
 * entry is gone server-side, so leaving a box to type into would be offering
 * something that cannot work.
 */
@Composable
fun CodeDeadScreen(
    origin: VerifyOrigin,
    modifier: Modifier = Modifier,
    heading: String = "That code no longer works",
    subtitle: String =
        "Verification codes last five minutes, and stop working after 3 wrong tries. " +
            "Send yourself a new one and it will arrive in a moment.",
    cardTitle: String = "Code expired or already used",
    cardBody: String =
        "Your account is untouched — it just still needs verifying before you can use Bookween.",
    error: String? = null,
    sending: Boolean = false,
    onSendNew: () -> Unit = {},
    onEscape: () -> Unit = {},
) {
    AuthShell(
        heading = heading,
        subtitle = { AuthSubtitle(subtitle) },
        modifier = modifier.testTag(VerifyTags.DEAD),
        footer = { AccentAction(origin.escapeLabel, onEscape, tag = VerifyTags.ESCAPE) },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            ErrorCard(cardTitle, cardBody)
            if (error != null) BookweenLabel(error, 12, BookweenPalette.error)
            PrimaryButton(
                label = "Send New Code",
                onClick = onSendNew,
                busy = sending,
                busyLabel = "Sending…",
                tag = AuthTags.SUBMIT,
            )
        }
    }
}
