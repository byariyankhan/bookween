package com.bookween.feature.write

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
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
import com.bookween.core.design.BookweenIcons
import com.bookween.core.design.BookweenLabel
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
 * The row scrolls sideways rather than wrapping: with the extras open there
 * are thirteen controls, and a bar that reflows to two rows moves every
 * button the moment one is pressed.
 */
@Composable
internal fun EditorToolbar(
    expanded: Boolean,
    isActive: (Tool) -> Boolean,
    isEnabled: (Tool) -> Boolean,
    onToggleExpanded: () -> Unit,
    onTool: (Tool) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .background(BookweenPalette.chrome)
            .padding(horizontal = 8.dp, vertical = 6.dp)
            .testTag(WriteTags.EDITOR_TOOLBAR),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            modifier = Modifier.weight(1f).horizontalScroll(rememberScrollState()),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(2.dp),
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
                .size(40.dp)
                .clip(RoundedCornerShape(8.dp))
                .clickable(onClick = onToggleExpanded)
                .semantics {
                    contentDescription =
                        if (expanded) "Fewer formatting options" else "More formatting options"
                }
                .testTag(WriteTags.EDITOR_MORE),
            contentAlignment = Alignment.Center,
        ) {
            // "−" is U+2212, not "-". The site's own character.
            BookweenLabel(if (expanded) "−" else "+", 16, BookweenPalette.text, FontWeight.W700)
        }
    }
}

@Composable
private fun ToolButton(tool: Tool, active: Boolean, enabled: Boolean, onClick: () -> Unit) {
    val ink = when {
        !enabled -> BookweenPalette.textFaint
        active -> BookweenPalette.accentContrast
        else -> BookweenPalette.text
    }
    Box(
        modifier = Modifier
            .size(40.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(if (active) BookweenPalette.accent else androidx.compose.ui.graphics.Color.Transparent)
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
                modifier = Modifier.size(18.dp),
            )
        } else {
            BookweenLabel(
                tool.label,
                if (tool == Tool.CODE) 12 else 14,
                ink,
                if (tool == Tool.BOLD) FontWeight.W700 else FontWeight.W600,
            )
        }
    }
}

@Composable
private fun Divider() {
    Box(
        modifier = Modifier
            .padding(horizontal = 4.dp)
            .width(1.dp)
            .height(20.dp)
            .background(BookweenPalette.border),
    )
}
