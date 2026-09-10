package com.bookween.core.design

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.bookween.core.model.Inline
import com.bookween.tokens.BookweenPalette

/**
 * The parts every Bookween form is made of.
 *
 * Every number here was read off the site's own classes rather than chosen:
 * a 48dp box with a 10dp radius on `--color-input`, a 1px `--color-border`
 * that turns accent on focus and error-red when wrong, a 12sp error line, a
 * full-width button with a vertical accent gradient. Two screens that share a
 * field ought to share the field.
 *
 * All text goes through [ArticleText] so a Bengali label, placeholder or error
 * gets the Bengali face — the same rule the reader follows, applied to the
 * screens where a reader types their own name.
 */
object BookweenForms {
    /** `--radius-control`. Every box and every button. */
    val ControlRadius = 10.dp

    /** `--radius-card`. The OTP boxes, the select triggers, the dead-code card. */
    val CardRadius = 14.dp

    /** `h-12` — and the platform minimum for something you tap. */
    val FieldHeight = 48.dp
}

/** 14sp bold on `--color-text-secondary`, as the site sets a field label. */
@Composable
fun FieldLabel(text: String, modifier: Modifier = Modifier) {
    BookweenLabel(text, 14, BookweenPalette.textSecondary, FontWeight.W700, modifier)
}

/** 12sp on `--color-error`. Absent entirely when there is nothing wrong. */
@Composable
fun FieldError(text: String?, modifier: Modifier = Modifier, tag: String? = null) {
    if (text == null) return
    BookweenLabel(
        text, 12, BookweenPalette.error, FontWeight.W400,
        if (tag != null) modifier.testTag(tag) else modifier,
    )
}

/**
 * One field: its label, its box, and its error.
 *
 * The border tells three states apart — resting, focused, wrong — and error
 * WINS over focus, because a field you are typing into is the one you most
 * need to be told is wrong.
 */
@Composable
fun BookweenField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    error: String? = null,
    keyboardType: KeyboardType = KeyboardType.Text,
    imeAction: ImeAction = ImeAction.Next,
    secret: Boolean = false,
    tag: String? = null,
    labelAccessory: (@Composable () -> Unit)? = null,
    trailing: (@Composable () -> Unit)? = null,
) {
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            FieldLabel(label)
            labelAccessory?.invoke()
        }
        FieldBox(value, onValueChange, placeholder, error != null, keyboardType, imeAction, secret, tag, trailing)
        FieldError(error, tag = tag?.let { "$it:error" })
    }
}

@Composable
fun FieldBox(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String = "",
    invalid: Boolean = false,
    keyboardType: KeyboardType = KeyboardType.Text,
    imeAction: ImeAction = ImeAction.Next,
    secret: Boolean = false,
    tag: String? = null,
    trailing: (@Composable () -> Unit)? = null,
) {
    val interactions = remember { MutableInteractionSource() }
    val focused by interactions.collectIsFocusedAsState()
    val border = when {
        invalid -> BookweenPalette.error
        focused -> BookweenPalette.accent
        else -> BookweenPalette.border
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(BookweenForms.FieldHeight)
            .clip(RoundedCornerShape(BookweenForms.ControlRadius))
            .background(BookweenPalette.input)
            .border(1.dp, border, RoundedCornerShape(BookweenForms.ControlRadius))
            .padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
            if (value.isEmpty() && placeholder.isNotEmpty()) {
                BookweenLabel(placeholder, 14, BookweenPalette.textMuted, FontWeight.W400)
            }
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                singleLine = true,
                interactionSource = interactions,
                textStyle = TextStyle(fontSize = 14.sp, color = BookweenPalette.text),
                cursorBrush = SolidColor(BookweenPalette.accent),
                visualTransformation = if (secret) PasswordVisualTransformation() else VisualTransformation.None,
                keyboardOptions = KeyboardOptions(keyboardType = keyboardType, imeAction = imeAction),
                modifier = (if (tag != null) Modifier.testTag(tag) else Modifier).fillMaxWidth(),
            )
        }
        trailing?.invoke()
    }
}

/**
 * The primary action.
 *
 * A vertical gradient from `--color-accent` to `--color-accent-gradient-to`,
 * 15sp bold, disabled at 60% — and while it is busy the label changes rather
 * than the button vanishing, so the screen never loses its floor.
 */
@Composable
fun PrimaryButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    busyLabel: String? = null,
    busy: Boolean = false,
    tag: String? = null,
) {
    val live = enabled && !busy
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(BookweenForms.FieldHeight)
            .clip(RoundedCornerShape(BookweenForms.ControlRadius))
            .background(
                Brush.verticalGradient(
                    listOf(BookweenPalette.accent, BookweenPalette.accentGradientTo),
                ),
            )
            // `clickable(enabled = …)` rather than omitting the modifier:
            // omitting it leaves a control that simply does nothing, while
            // this one announces itself as disabled to TalkBack and to Switch
            // Access, which is the difference between a dead button and a
            // button that says why.
            .clickable(enabled = live, onClick = onClick)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(
            text = if (busy && busyLabel != null) busyLabel else label,
            size = 15,
            // Disabled is the site's `opacity-60` on the whole button; here it
            // is the label that dims, because the gradient is the identity and
            // fading it reads as a different colour rather than a dead control.
            colour = BookweenPalette.accentContrast.copy(alpha = if (live) 1f else 0.6f),
            weight = FontWeight.W700,
        )
    }
}

/**
 * A row with a switch: a label, a sentence, and the control.
 *
 * A switch, drawn rather than Material's.
 *
 * Material's Switch brings its own colour roles and its own thumb; this is the
 * site's language — an accent track and a plain knob — with Android's touch
 * target and ripple around it, which is the rule the whole app follows.
 */
@Composable
fun ToggleRow(
    label: String,
    body: String,
    on: Boolean,
    tag: String,
    onToggle: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp)
            .clickable(onClick = onToggle)
            .padding(vertical = 8.dp)
            .semantics { contentDescription = if (on) "$label, on" else "$label, off" }
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            BookweenLabel(label, 15, BookweenPalette.text, FontWeight.W500)
            BookweenLabel(body, 12, BookweenPalette.textMuted, lineHeight = 17)
        }
        Box(
            modifier = Modifier
                .padding(start = 12.dp)
                .size(width = 44.dp, height = 26.dp)
                .clip(RoundedCornerShape(percent = 50))
                .background(if (on) BookweenPalette.accent else BookweenPalette.input)
                .border(
                    1.dp,
                    if (on) BookweenPalette.accent else BookweenPalette.border,
                    RoundedCornerShape(percent = 50),
                )
                .padding(3.dp),
            contentAlignment = if (on) Alignment.CenterEnd else Alignment.CenterStart,
        ) {
            Box(
                modifier = Modifier
                    .size(20.dp)
                    .clip(CircleShape)
                    .background(if (on) BookweenPalette.accentContrast else BookweenPalette.textMuted),
            )
        }
    }
}

/**
 * A pill: an interest, a language.
 *
 * `--radius-pill`, 16dp by 10dp of padding, 14sp — and a 48dp tap target
 * around it, which the site does not need and a phone does. That is the
 * mechanic adapting; the pill itself is the site's.
 */
@Composable
fun BookweenChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    tag: String? = null,
) {
    val fill = if (selected) BookweenPalette.accent else BookweenPalette.input
    val edge = if (selected) BookweenPalette.accent else BookweenPalette.border
    val ink = if (selected) BookweenPalette.accentContrast else BookweenPalette.text
    val alpha = if (enabled || selected) 1f else 0.4f

    Box(
        modifier = modifier
            .clip(RoundedCornerShape(percent = 50))
            .background(fill.copy(alpha = alpha))
            .border(1.dp, edge.copy(alpha = alpha), RoundedCornerShape(percent = 50))
            .clickable(enabled = enabled || selected, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 10.dp)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(label, 14, ink.copy(alpha = alpha), FontWeight.W400)
    }
}

/**
 * Any short run of interface text, with the Bengali face where it belongs.
 *
 * Named rather than inlined at forty call sites: the whole point of
 * [ArticleText] is that no string reaches the screen without being cut into
 * script runs first, and a helper is how that stays true.
 */
@Composable
fun BookweenLabel(
    text: String,
    size: Int,
    colour: Color,
    weight: FontWeight = FontWeight.W400,
    modifier: Modifier = Modifier,
    lineHeight: Int = size + 6,
    align: TextAlign = TextAlign.Start,
    /** The site's own italic placeholders — "Add a bio", "Add location". */
    italic: Boolean = false,
    /** `truncate` and `line-clamp-2`: the ellipsis is the site's, not a cut. */
    maxLines: Int = Int.MAX_VALUE,
    /** The site's `tracking-[…em]`, in em. Small caps headings are the only users. */
    letterSpacing: Float = 0f,
) {
    BasicText(
        text = ArticleText.build(listOf(Inline(text)), pairing = BookweenFonts.Interface, baseWeight = weight),
        style = TextStyle(
            fontSize = size.sp,
            lineHeight = lineHeight.sp,
            fontWeight = weight,
            fontStyle = if (italic) FontStyle.Italic else FontStyle.Normal,
            color = colour,
            textAlign = align,
            letterSpacing = letterSpacing.em,
        ),
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
        modifier = modifier,
    )
}

/** A borderless text button in accent — "Forgot password?", "Resend Code". */
@Composable
fun AccentAction(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    size: Int = 13,
    tag: String? = null,
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(6.dp))
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 6.dp, vertical = 8.dp)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
    ) {
        BookweenLabel(
            label, size,
            BookweenPalette.accent.copy(alpha = if (enabled) 1f else 0.5f),
            FontWeight.W600,
        )
    }
}

/** A tappable square big enough for a finger, whatever is drawn inside it. */
@Composable
fun TapTarget(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 48.dp,
    tag: String? = null,
    content: @Composable () -> Unit,
) {
    Box(
        modifier = modifier
            .size(size)
            .clip(RoundedCornerShape(percent = 50))
            .clickable(onClick = onClick)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        contentAlignment = Alignment.Center,
    ) { content() }
}

/** The error card on the code-dead screens: error border, error fill at 15%. */
@Composable
fun ErrorCard(title: String, body: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(BookweenForms.CardRadius))
            .background(BookweenPalette.error.copy(alpha = 0.15f))
            .border(
                BorderStroke(1.dp, BookweenPalette.error),
                RoundedCornerShape(BookweenForms.CardRadius),
            )
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        BookweenLabel(title, 13, BookweenPalette.text, FontWeight.W600)
        BookweenLabel(body, 12, BookweenPalette.textMuted, lineHeight = 17)
    }
}
