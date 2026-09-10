package com.bookween.core.design

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.model.Otp
import com.bookween.tokens.BookweenPalette

/**
 * The site's seven code boxes, drawn once for every screen that asks for a code.
 *
 * The site draws seven separate inputs and moves focus between them, which on
 * a phone fights the keyboard, breaks one-time-code autofill and makes
 * backspace not work at all.
 *
 * Android has a better mechanic for the same picture. One invisible field
 * holds the code and the boxes are drawn from it, so the platform's own
 * one-time-code autofill fills it in a single write, backspace behaves, and
 * there is no focus to move between boxes. What a reader sees — seven boxes,
 * 48dp tall, `--radius-card`, filling left to right — is the site's.
 *
 * It lives here rather than inside the verify-email screen because it is now
 * asked for twice: verifying an address at sign-up, and confirming a NEW
 * address from Settings. Two drawings of one control is how they drift.
 */
@Composable
fun OtpField(
    code: String,
    onCode: (String) -> Unit,
    modifier: Modifier = Modifier,
    invalid: Boolean = false,
    disabled: Boolean = false,
    /**
     * What a screen reader is told. The boxes are drawings, so this is the
     * only focusable thing here and the only place the label can go.
     */
    label: String = "Email verification code",
    tag: String? = null,
    boxTag: (Int) -> String? = { null },
) {
    Box(modifier = modifier.fillMaxWidth()) {
        BasicTextField(
            value = code,
            onValueChange = { if (!disabled) onCode(Otp.normalize(it)) },
            singleLine = true,
            enabled = !disabled,
            textStyle = TextStyle(color = Color.Transparent, fontSize = 1.sp),
            cursorBrush = SolidColor(Color.Transparent),
            keyboardOptions = KeyboardOptions(
                keyboardType = KeyboardType.NumberPassword,
                imeAction = ImeAction.Done,
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(BookweenForms.FieldHeight)
                // Present to the platform and to the test tree, invisible to
                // the reader — the boxes below are what is seen.
                .alpha(0.01f)
                .semantics { contentDescription = label }
                .then(tag?.let { Modifier.testTag(it) } ?: Modifier),
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(9.dp, Alignment.CenterHorizontally),
        ) {
            for (index in 0 until Otp.LENGTH) {
                OtpBox(code.getOrNull(index), invalid, boxTag(index))
            }
        }
    }
}

@Composable
private fun OtpBox(digit: Char?, invalid: Boolean, tag: String?) {
    Box(
        modifier = Modifier
            .width(39.dp)
            .height(BookweenForms.FieldHeight)
            .clip(RoundedCornerShape(BookweenForms.CardRadius))
            .background(BookweenPalette.input)
            .border(
                1.dp,
                if (invalid) BookweenPalette.error else BookweenPalette.border,
                RoundedCornerShape(BookweenForms.CardRadius),
            )
            .then(tag?.let { Modifier.testTag(it) } ?: Modifier),
        contentAlignment = Alignment.Center,
    ) {
        if (digit != null) {
            BookweenLabel(digit.toString(), 18, BookweenPalette.text, FontWeight.W600)
        }
    }
}
