package com.bookween.feature.account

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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.HorizontalDivider
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.TapTarget
import com.bookween.core.design.WriterBadge
import com.bookween.tokens.BookweenPalette

/** The bar every account screen opens with. */
@Composable
internal fun AccountHeader(
    title: String,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
    trailing: (@Composable () -> Unit)? = null,
) {
    Column(modifier = modifier.fillMaxWidth().background(BookweenPalette.chrome)) {
        Row(
            modifier = Modifier
                .statusBarsPadding()
                .fillMaxWidth()
                .height(52.dp)
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TapTarget(onBack) {
                BookweenLabel(
                    "←",
                    18,
                    BookweenPalette.text,
                    FontWeight.W600,
                    modifier = Modifier.semantics { contentDescription = "Go back" },
                )
            }
            BookweenLabel(title, 17, BookweenPalette.text, FontWeight.W700, Modifier.weight(1f))
            trailing?.invoke()
        }
        HorizontalDivider(thickness = 1.dp, color = BookweenPalette.border)
    }
}

/** A section heading inside a settings list. */
@Composable
internal fun SectionLabel(text: String, modifier: Modifier = Modifier) {
    BookweenLabel(
        text,
        11,
        BookweenPalette.textFaint,
        FontWeight.W700,
        modifier = modifier.padding(top = 8.dp),
    )
}

/** A row that goes somewhere. */
@Composable
internal fun LinkRow(label: String, tag: String, onClick: () -> Unit, detail: String? = null) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp)
            .clickable(onClick = onClick)
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            BookweenLabel(label, 15, BookweenPalette.text, FontWeight.W500)
            detail?.let { BookweenLabel(it, 12, BookweenPalette.textMuted, lineHeight = 17) }
        }
        BookweenLabel("›", 16, BookweenPalette.textMuted, FontWeight.W600)
    }
}

/**
 * A switch, drawn rather than Material's.
 *
 * Material's Switch brings its own colour roles and its own thumb; this is the
 * site's language — an accent track and a plain knob — with Android's touch
 * target and ripple around it, which is the rule the whole app follows.
 */
@Composable
internal fun ToggleRow(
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

/** A multi-line field with a counter the server's own limit decides. */
@Composable
internal fun TextArea(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    maxLength: Int,
    tag: String,
    modifier: Modifier = Modifier,
    minHeight: androidx.compose.ui.unit.Dp = 96.dp,
) {
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = minHeight)
                .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                .background(BookweenPalette.input)
                .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.ControlRadius))
                .padding(horizontal = 14.dp, vertical = 12.dp),
        ) {
            if (value.isEmpty()) BookweenLabel(placeholder, 14, BookweenPalette.textMuted)
            BasicTextField(
                value = value,
                // Enforced, not merely displayed: the server TRIMS silently,
                // so a bio typed past the limit would be shortened without the
                // writer being told.
                onValueChange = { onValueChange(it.take(maxLength)) },
                textStyle = TextStyle(fontSize = 14.sp, lineHeight = 20.sp, color = BookweenPalette.text),
                cursorBrush = SolidColor(BookweenPalette.accent),
                modifier = Modifier.fillMaxWidth().testTag(tag),
            )
        }
        BookweenLabel(
            "${value.length}/$maxLength",
            11,
            BookweenPalette.textFaint,
            modifier = Modifier.fillMaxWidth(),
            align = androidx.compose.ui.text.style.TextAlign.End,
        )
    }
}

/** One person in a list — a friend, a request. */
@Composable
internal fun PersonRow(
    name: String,
    initials: String,
    image: String?,
    colour: Color,
    detail: String?,
    tag: String,
    /** Null draws no badge — a reader has none, and that is not a blank circle. */
    badgeSlug: String? = null,
    onClick: () -> Unit,
    trailing: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 64.dp)
            .clickable(onClick = onClick)
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (image != null) {
            AsyncImage(
                model = image,
                contentDescription = null,
                modifier = Modifier.size(44.dp).clip(CircleShape),
            )
        } else {
            Box(
                modifier = Modifier.size(44.dp).clip(CircleShape).background(colour),
                contentAlignment = Alignment.Center,
            ) { BookweenLabel(initials, 15, BookweenPalette.text, FontWeight.W600) }
        }
        Column(
            modifier = Modifier.weight(1f).padding(start = 12.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                BookweenLabel(
                    name, 15, BookweenPalette.text, FontWeight.W600,
                    modifier = Modifier.weight(1f, fill = false),
                )
                // Every name the site draws carries this. A friends list is
                // not an exception, and it was one.
                WriterBadge(badgeSlug, size = 14.dp)
            }
            detail?.let { BookweenLabel(it, 12, BookweenPalette.textMuted, lineHeight = 17) }
        }
        trailing?.invoke()
    }
}

/** A small pill, for the inline actions on a request. */
@Composable
internal fun SmallButton(
    label: String,
    filled: Boolean,
    tag: String,
    onClick: () -> Unit,
    enabled: Boolean = true,
) {
    Box(
        modifier = Modifier
            .padding(start = 8.dp)
            .height(34.dp)
            .clip(RoundedCornerShape(percent = 50))
            .background(if (filled) BookweenPalette.accent else BookweenPalette.input)
            .border(
                1.dp,
                if (filled) BookweenPalette.accent else BookweenPalette.border,
                RoundedCornerShape(percent = 50),
            )
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 14.dp)
            .testTag(tag),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(
            label,
            13,
            if (filled) BookweenPalette.accentContrast else BookweenPalette.text,
            FontWeight.W600,
        )
    }
}

/**
 * The palette slot the server named, or a literal hex.
 *
 * The server decides a person's colour so every client draws the same one;
 * hashing it again here would give the app its own answer.
 */
internal fun avatarColour(value: String): Color = when (value.removePrefix("avatar-")) {
    "1" -> BookweenPalette.avatar1
    "2" -> BookweenPalette.avatar2
    "3" -> BookweenPalette.avatar3
    "4" -> BookweenPalette.avatar4
    "5" -> BookweenPalette.avatar5
    "6" -> BookweenPalette.avatar6
    "7" -> BookweenPalette.avatar7
    "8" -> BookweenPalette.avatar8
    "9" -> BookweenPalette.avatar9
    "10" -> BookweenPalette.avatar10
    "11" -> BookweenPalette.avatar11
    "12" -> BookweenPalette.avatar12
    else -> runCatching { Color(android.graphics.Color.parseColor(value)) }
        .getOrDefault(BookweenPalette.surface)
}
