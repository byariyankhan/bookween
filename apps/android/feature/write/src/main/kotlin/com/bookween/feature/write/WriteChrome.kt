package com.bookween.feature.write

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.TapTarget
import com.bookween.tokens.BookweenPalette

/**
 * The site's `MobilePageHeader`: a back arrow and a title on a bordered bar.
 *
 * [backLabel] is the accessibility name, and it differs per screen on the site
 * — "Go back" on the drafts list, "Back" on the application form, "Back to
 * previous page" in the editor. Carried across rather than normalised, because
 * these are the words a screen reader actually speaks.
 */
@Composable
internal fun WriteHeader(
    title: String,
    backLabel: String,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
    backTag: String? = null,
    trailing: (@Composable () -> Unit)? = null,
) {
    Column(modifier = modifier.fillMaxWidth().background(BookweenPalette.chrome)) {
        Row(
            modifier = Modifier
                .statusBarsPadding()
                .fillMaxWidth()
                .height(48.dp)
                .padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TapTarget(onBack, tag = backTag) {
                Icon(
                    Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = backLabel,
                    tint = BookweenPalette.text,
                    modifier = Modifier.size(20.dp),
                )
            }
            BookweenLabel(title, 16, BookweenPalette.text, FontWeight.W700)
            Box(modifier = Modifier.weight(1f))
            trailing?.invoke()
        }
        HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border)
    }
}

/** A heading and its explanatory line, the pair every Write screen opens with. */
@Composable
internal fun ScreenIntro(heading: String, subtitle: String?, modifier: Modifier = Modifier) {
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        BookweenLabel(heading, 24, BookweenPalette.text, FontWeight.W700, lineHeight = 28)
        if (subtitle != null) {
            BookweenLabel(subtitle, 14, BookweenPalette.textMuted, lineHeight = 21)
        }
    }
}

/**
 * A multi-line field.
 *
 * [BookweenField] is single-line by design — it is the auth screens' field.
 * Notes, alt text and a link URL want the same box with several lines in it,
 * and a `maxLength` that is enforced rather than merely displayed: the server
 * TRIMS silently, so a note typed past 1000 characters would be shortened
 * without the writer being told.
 */
@Composable
internal fun BookweenTextArea(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    minHeight: androidx.compose.ui.unit.Dp = 160.dp,
    maxLength: Int? = null,
    tag: String? = null,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = minHeight)
            .clip(RoundedCornerShape(BookweenForms.ControlRadius))
            .background(BookweenPalette.input)
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.ControlRadius))
            .padding(horizontal = 14.dp, vertical = 12.dp),
    ) {
        if (value.isEmpty() && placeholder.isNotEmpty()) {
            BookweenLabel(placeholder, 14, BookweenPalette.textMuted, lineHeight = 21)
        }
        BasicTextField(
            value = value,
            onValueChange = { next ->
                onValueChange(if (maxLength != null && next.length > maxLength) next.take(maxLength) else next)
            },
            textStyle = TextStyle(fontSize = 14.sp, lineHeight = 21.sp, color = BookweenPalette.text),
            cursorBrush = SolidColor(BookweenPalette.accent),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Default),
            modifier = (if (tag != null) Modifier.testTag(tag) else Modifier).fillMaxWidth(),
        )
    }
}

/**
 * The site's `<select>`: a 48dp box that opens the options beneath it.
 *
 * Not Material's ExposedDropdownMenu — that draws Material's own container,
 * elevation and text field, which is a different visual language from the
 * site's bordered control. What IS taken from the platform is the tap target
 * and the ripple.
 */
@Composable
internal fun BookweenSelect(
    value: String,
    placeholder: String,
    expanded: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
    tag: String? = null,
    options: @Composable () -> Unit,
) {
    Column(modifier = modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(BookweenForms.FieldHeight)
                .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                .background(BookweenPalette.input)
                .border(
                    1.dp,
                    if (expanded) BookweenPalette.accent else BookweenPalette.border,
                    RoundedCornerShape(BookweenForms.ControlRadius),
                )
                .clickable(onClick = onToggle)
                .padding(horizontal = 16.dp)
                .then(if (tag != null) Modifier.testTag(tag) else Modifier),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            BookweenLabel(
                value.ifEmpty { placeholder },
                14,
                if (value.isEmpty()) BookweenPalette.textMuted else BookweenPalette.text,
                modifier = Modifier.weight(1f),
            )
            Chevron(if (expanded) 270f else 90f)
        }
        if (expanded) {
            Column(
                modifier = Modifier
                    .padding(top = 6.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(BookweenForms.CardRadius))
                    .background(BookweenPalette.popup)
                    .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.CardRadius))
                    .padding(vertical = 4.dp),
            ) { options() }
        }
    }
}

/** One row inside a [BookweenSelect] or a settings list. */
@Composable
internal fun OptionRow(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    detail: String? = null,
    enabled: Boolean = true,
    tag: String? = null,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 10.dp)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            BookweenLabel(
                label,
                14,
                if (enabled) BookweenPalette.text.copy(alpha = 1f) else BookweenPalette.text.copy(alpha = 0.6f),
                if (selected) FontWeight.W600 else FontWeight.W400,
            )
            if (detail != null) {
                BookweenLabel(detail, 11, BookweenPalette.textMuted, lineHeight = 16)
            }
        }
        if (selected) {
            // The site's own tick. A radio dot would be Material's answer to
            // the same question and a different mark from the one on the web.
            BookweenLabel("✓", 14, BookweenPalette.accent, FontWeight.W700)
        }
    }
}

/** `›`, rotated the way the site rotates its chevron. */
@Composable
private fun Chevron(degrees: Float) {
    BookweenLabel(
        if (degrees > 180f) "⌃" else "›",
        14,
        BookweenPalette.textMuted,
        FontWeight.W600,
    )
}

/** A borderless dashed box — the upload targets. */
@Composable
internal fun DashedBox(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    tag: String? = null,
    content: @Composable () -> Unit,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(BookweenForms.ControlRadius))
            .background(BookweenPalette.input)
            .border(
                1.dp,
                BookweenPalette.borderStrong,
                RoundedCornerShape(BookweenForms.ControlRadius),
            )
            .clickable(enabled = enabled, onClick = onClick)
            .padding(16.dp)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        contentAlignment = Alignment.Center,
    ) { content() }
}

/** A plain bordered card — the empty states and the informational notes. */
@Composable
internal fun NoteCard(
    modifier: Modifier = Modifier,
    fill: Color = BookweenPalette.card,
    border: Color = BookweenPalette.border,
    content: @Composable () -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(BookweenForms.CardRadius))
            .background(fill)
            .border(1.dp, border, RoundedCornerShape(BookweenForms.CardRadius))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) { content() }
}
