package com.bookween.feature.write

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.bookween.core.design.BookweenForms
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
import com.bookween.tokens.BookweenColorsUsed
import com.bookween.tokens.BookweenPalette

/**
 * One button of the phone toolbar.
 *
 * [label] is what is drawn and [description] is what a screen reader says —
 * both taken from `editor-toolbar.tsx`, where the visible mark is a single
 * character ("H2", "❝", "•") and the aria-label is the word. Neither is
 * derivable from the other, so both are written down.
 */
internal enum class Tool(
    val label: String,
    val description: String,
    /** Behind the "+" on the site: the second row, hidden until asked for. */
    val extra: Boolean = false,
    val icon: Int? = null,
) {
    HEADING("H2", "Heading"),
    BOLD("B", "Bold"),
    ITALIC("I", "Italic"),
    QUOTE("❝", "Blockquote"),
    BULLET("•", "Bullet list"),
    LINK("", "Insert link", icon = BookweenIcons.link),
    IMAGE("", "Insert image", icon = BookweenIcons.image),
    SUBHEADING("H3", "Subheading", extra = true),
    STRIKE("S", "Strikethrough", extra = true),
    ORDERED("1.", "Ordered list", extra = true),
    CODE("</>", "Code block", extra = true),
    RULE("—", "Horizontal rule", extra = true),
    ALT("ALT", "Describe the selected image", extra = true),
}

/**
 * The formatting bar.
 *
 * The site's dividers and its `+` / `−` more-toggle are kept, including the
 * fact that the collapsed label is a plain "+" and the expanded one is U+2212
 * MINUS SIGN rather than a hyphen. Normalising that changes a real string.
 *
 * The shape is the site's too, which it was not: `fixed inset-x-3 bottom-0
 * min-h-11 rounded-t-card border border-b-0 bg-surface px-1.5` — a card with
 * 12 of gutter either side and its top corners rounded, not the full-width
 * flat strip in the app's own chrome colour that the founder photographed on
 * 2026-09-10 beside the site.
 *
 * And it WRAPS rather than scrolling sideways. The site's `flex-wrap` is what
 * a phone does with thirteen controls; a strip that scrolls hides half of
 * them behind a gesture most people never find, which is the same reason the
 * extras went behind the "+" in the first place.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun EditorToolbar(
    expanded: Boolean,
    isActive: (Tool) -> Boolean,
    isEnabled: (Tool) -> Boolean,
    onToggleExpanded: () -> Unit,
    onTool: (Tool) -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(
        topStart = BookweenForms.CardRadius,
        topEnd = BookweenForms.CardRadius,
        bottomStart = 0.dp,
        bottomEnd = 0.dp,
    )
    Row(
        modifier = modifier
            .fillMaxWidth()
            // inset-x-3: the bar does not touch either edge.
            .padding(horizontal = 12.dp)
            .clip(shape)
            .background(BookweenPalette.surface)
            .border(1.dp, BookweenPalette.border, shape)
            .heightIn(min = 44.dp)
            .padding(horizontal = 6.dp, vertical = 4.dp)
            .testTag(WriteTags.EDITOR_TOOLBAR),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        FlowRow(
            modifier = Modifier.weight(1f),
            horizontalArrangement = Arrangement.spacedBy(2.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            for (tool in Tool.entries) {
                if (tool.extra && !expanded) continue
                if (tool == Tool.BOLD || tool == Tool.QUOTE || tool == Tool.LINK) Divider()
                if (tool == Tool.SUBHEADING) Divider()
                ToolButton(
                    tool = tool,
                    active = isActive(tool),
                    enabled = isEnabled(tool),
                    onClick = { onTool(tool) },
                )
            }
        }
        Box(
            modifier = Modifier
                .height(32.dp)
                .width(40.dp)
                .clip(RoundedCornerShape(BookweenForms.ControlRadius))
                .clickable(onClick = onToggleExpanded)
                .semantics {
                    contentDescription =
                        if (expanded) "Fewer formatting options" else "More formatting options"
                }
                .testTag(WriteTags.EDITOR_MORE),
            contentAlignment = Alignment.Center,
        ) {
            // "−" is U+2212, not "-". The site's own character.
            BookweenLabel(if (expanded) "−" else "+", 18, BookweenPalette.textMuted, FontWeight.W400)
        }
    }
}

/**
 * One control: `h-8 w-10 rounded-control text-sm font-medium`.
 *
 * Idle is MUTED, not the body colour — the bar is a set of tools beside the
 * writing, not part of it — and an active one is `bg-accent/[0.15]
 * text-accent` rather than a solid accent block with white on it.
 */
@Composable
private fun ToolButton(tool: Tool, active: Boolean, enabled: Boolean, onClick: () -> Unit) {
    val ink = when {
        !enabled -> BookweenPalette.textFaint
        active -> BookweenPalette.accent
        else -> BookweenPalette.textMuted
    }
    Box(
        modifier = Modifier
            .height(32.dp)
            .width(40.dp)
            .clip(RoundedCornerShape(BookweenForms.ControlRadius))
            .background(
                if (active) BookweenColorsUsed.c260F6B57
                else androidx.compose.ui.graphics.Color.Transparent,
            )
            .clickable(enabled = enabled, onClick = onClick)
            .semantics { contentDescription = tool.description }
            .testTag(WriteTags.tool(tool.name)),
        contentAlignment = Alignment.Center,
    ) {
        val icon = tool.icon
        if (icon != null) {
            Image(
                painter = painterResource(icon),
                contentDescription = null,
                colorFilter = ColorFilter.tint(ink),
                modifier = Modifier.size(16.dp),
            )
        } else {
            BookweenLabel(
                tool.label,
                if (tool == Tool.CODE) 12 else 14,
                ink,
                if (tool == Tool.BOLD) FontWeight.W700 else FontWeight.W500,
            )
        }
    }
}

/** `mx-1 h-6 w-px bg-border`. */
@Composable
private fun Divider() {
    Box(
        modifier = Modifier
            .padding(horizontal = 4.dp)
            .width(1.dp)
            .height(24.dp)
            .background(BookweenPalette.border),
    )
}
