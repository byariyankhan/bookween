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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenLabel
import com.bookween.core.design.PrimaryButton
import com.bookween.tokens.BookweenPalette

/**
 * "Publishing on Bookween is earned."
 *
 * The four paragraphs below are the ONLY explanation a refused writer ever
 * gets of why the product said no, so they are carried word for word from
 * `verify-author-sheet.tsx` rather than paraphrased. Rewriting them into
 * something shorter would be rewriting the product's answer to its readers.
 *
 * "Apply Now" does not close the sheet on the site — it pushes the route and
 * relies on the host unmounting. Here the caller closes it, because a sheet
 * left mounted behind the new screen is the literal port of that oversight
 * and Android will happily show it to you.
 */
@Composable
fun VerifyAuthorSheet(
    onDismiss: () -> Unit,
    onApply: () -> Unit,
    modifier: Modifier = Modifier,
) {
    BookweenBottomSheet(
        onDismiss = onDismiss,
        modifier = modifier,
        scrimLabel = CLOSE_LABEL,
        minHeight = 570.dp,
        tag = WriteTags.SHEET,
        scrimTag = WriteTags.SHEET_SCRIM,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
            BookweenLabel(
                HEADING,
                24,
                BookweenPalette.text,
                FontWeight.W700,
                lineHeight = 30,
                modifier = Modifier.padding(top = 8.dp),
            )
            for (paragraph in BODY) {
                BookweenLabel(paragraph, 14, BookweenPalette.textMuted, lineHeight = 22)
            }
            Row(
                modifier = Modifier.fillMaxWidth().padding(top = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlineButton(
                    label = "Dismiss",
                    onClick = onDismiss,
                    modifier = Modifier.weight(1f),
                    tag = WriteTags.SHEET_DISMISS,
                )
                PrimaryButton(
                    label = "Apply Now",
                    onClick = onApply,
                    modifier = Modifier.weight(1f),
                    tag = WriteTags.SHEET_APPLY,
                )
            }
        }
    }
}

/** The site's bordered, transparent secondary button. */
@Composable
internal fun OutlineButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    tag: String? = null,
) {
    Box(
        modifier = modifier
            .height(BookweenForms.FieldHeight)
            .clip(RoundedCornerShape(BookweenForms.ControlRadius))
            .border(1.dp, BookweenPalette.border, RoundedCornerShape(BookweenForms.ControlRadius))
            .clickable(enabled = enabled, onClick = onClick)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(
            label,
            14,
            BookweenPalette.text.copy(alpha = if (enabled) 1f else 0.6f),
            FontWeight.W600,
        )
    }
}

/** The site's error-red filled button — "Delete Permanently". */
@Composable
internal fun DangerButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    tag: String? = null,
) {
    Box(
        modifier = modifier
            .height(BookweenForms.FieldHeight)
            .clip(RoundedCornerShape(BookweenForms.ControlRadius))
            .background(BookweenPalette.error.copy(alpha = if (enabled) 1f else 0.6f))
            .clickable(enabled = enabled, onClick = onClick)
            .then(if (tag != null) Modifier.testTag(tag) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(label, 14, BookweenPalette.accentContrast, FontWeight.W700)
    }
}

internal const val CLOSE_LABEL = "Close author verification"
internal const val HEADING = "Publishing on Bookween is earned."

internal val BODY = listOf(
    "Bookween values the time and effort of every reader. That's why publishing is limited " +
        "to people whose work, profession, expertise, or established background has been " +
        "reviewed and verified by Bookween.",
    "We want every article here to feel worth opening, worth reading, and worth the time " +
        "someone gives to it.",
    "If you have something thoughtful and valuable to contribute, apply for verification and " +
        "become a verified publisher on Bookween.",
)
