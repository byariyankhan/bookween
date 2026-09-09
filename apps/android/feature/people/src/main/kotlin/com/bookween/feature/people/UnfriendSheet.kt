package com.bookween.feature.people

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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenBottomSheet
import com.bookween.core.design.BookweenLabel
import com.bookween.tokens.BookweenPalette

object UnfriendTags {
    const val SHEET = "unfriend:sheet"
    const val CONFIRM = "unfriend:confirm"
    const val CANCEL = "unfriend:cancel"
}

/**
 * "Unfriend Ariyan?" — the site's own confirmation, in its own words.
 *
 * Accent, not red: the frame makes Unfriend the accent action, because
 * nothing is destroyed that a new request cannot rebuild — which is exactly
 * what the sentence above the buttons says.
 */
@Composable
fun UnfriendSheet(
    name: String,
    busy: Boolean,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
) {
    val firstName = name.trim().split(Regex("\\s+")).firstOrNull()?.takeIf { it.isNotEmpty() } ?: name
    BookweenBottomSheet(onDismiss = onDismiss, scrimLabel = "Cancel", tag = UnfriendTags.SHEET) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            BookweenLabel(
                name.uppercase(), 14, BookweenPalette.textMuted, FontWeight.W600,
                align = TextAlign.Center,
            )
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                BookweenLabel(
                    "Unfriend $firstName?", 18, BookweenPalette.text, FontWeight.W700,
                    align = TextAlign.Center,
                )
                BookweenLabel(
                    "They won't be notified. You'll need to send a new friend request " +
                        "to reconnect.",
                    13, BookweenPalette.textMuted, lineHeight = 20, align = TextAlign.Center,
                )
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Choice("Cancel", filled = false, enabled = !busy, onClick = onDismiss, tag = UnfriendTags.CANCEL, modifier = Modifier.weight(1f))
                Choice(
                    if (busy) "Removing…" else "Unfriend",
                    filled = true, enabled = !busy, onClick = onConfirm,
                    tag = UnfriendTags.CONFIRM, modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
private fun Choice(
    label: String,
    filled: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
    tag: String,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .height(44.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(if (filled) BookweenPalette.accent else BookweenPalette.canvas)
            .then(
                if (filled) Modifier
                else Modifier.border(1.5.dp, BookweenPalette.border, RoundedCornerShape(8.dp)),
            )
            .clickable(enabled = enabled, onClick = onClick)
            .testTag(tag),
        contentAlignment = Alignment.Center,
    ) {
        BookweenLabel(
            label, 14,
            if (filled) BookweenPalette.accentContrast else BookweenPalette.text,
            FontWeight.W700,
        )
    }
}
