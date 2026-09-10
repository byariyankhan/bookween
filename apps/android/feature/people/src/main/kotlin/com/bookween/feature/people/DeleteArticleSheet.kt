package com.bookween.feature.people

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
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
import com.bookween.tokens.BookweenPalette

object DeleteArticleTags {
    const val SHEET = "article:delete:sheet"
    const val CONFIRM = "article:delete:confirm"
    const val CANCEL = "article:delete:cancel"
    const val ERROR = "article:delete:error"
}

/**
 * "Delete Article?"
 *
 * `delete-article-sheet.tsx` with its own heading and its own sentence — the
 * drafts list overrides both to talk about a draft, and this is the one that
 * does not: an article takes its comments and its engagement with it.
 *
 * Red, not the accent green Figma 06.13 fills it with, and the site's own note
 * says why: this is the one action here that destroys readers' comments as
 * well as the writer's work.
 */
@Composable
internal fun DeleteArticleSheet(
    deleting: Boolean,
    error: String?,
    onConfirm: () -> Unit,
    onCancel: () -> Unit,
) {
    BookweenBottomSheet(
        // While the request is in flight the sheet cannot be dismissed out
        // from under it, which is the site's rule too.
        onDismiss = { if (!deleting) onCancel() },
        scrimLabel = "Cancel article deletion",
        tag = DeleteArticleTags.SHEET,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            BookweenLabel("Delete Article?", 20, BookweenPalette.text, FontWeight.W700)
            BookweenLabel(
                "This action cannot be undone. Your article, along with all its comments " +
                    "and engagement data, will be permanently removed.",
                14,
                BookweenPalette.textMuted,
                lineHeight = 21,
            )
            error?.let {
                BookweenLabel(
                    it,
                    13,
                    BookweenPalette.error,
                    lineHeight = 19,
                    modifier = Modifier.testTag(DeleteArticleTags.ERROR),
                )
            }
            SheetButton(
                label = if (deleting) "Deleting..." else "Delete Permanently",
                enabled = !deleting,
                fill = BookweenPalette.error,
                ink = BookweenPalette.accentContrast,
                tag = DeleteArticleTags.CONFIRM,
                onClick = onConfirm,
            )
            SheetButton(
                label = "Cancel",
                enabled = !deleting,
                fill = null,
                ink = BookweenPalette.text,
                tag = DeleteArticleTags.CANCEL,
                onClick = onCancel,
            )
        }
    }
}

@Composable
private fun SheetButton(
    label: String,
    enabled: Boolean,
    fill: androidx.compose.ui.graphics.Color?,
    ink: androidx.compose.ui.graphics.Color,
    tag: String,
    onClick: () -> Unit,
) {
    val shape = RoundedCornerShape(BookweenForms.ControlRadius)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(BookweenForms.FieldHeight)
            .clip(shape)
            .then(
                if (fill != null) Modifier.background(fill.copy(alpha = if (enabled) 1f else 0.6f))
                else Modifier.border(1.dp, BookweenPalette.border, shape),
            )
            .clickable(enabled = enabled, onClick = onClick)
            .testTag(tag),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(label, 14, ink.copy(alpha = if (enabled) 1f else 0.6f), FontWeight.W700)
    }
}
