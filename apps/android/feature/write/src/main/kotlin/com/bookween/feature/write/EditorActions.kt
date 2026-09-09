package com.bookween.feature.write

import androidx.compose.ui.text.TextRange
import com.bookween.core.model.BlockKind
import com.bookween.core.model.EditorBlock
import com.bookween.core.model.Mark
import com.bookween.core.model.MarkRange
import com.bookween.core.model.Marks

/**
 * What each toolbar button does to a block.
 *
 * Pure functions over the document, deliberately: this is where an editor
 * loses people's writing, and a `when` over an enum can be tested to
 * exhaustion while a lambda inside a composable can only be tried by hand.
 */

/** The mark a button applies, or null for the buttons that change the block. */
internal fun markOf(tool: Tool): Mark? = when (tool) {
    Tool.BOLD -> Mark.BOLD
    Tool.ITALIC -> Mark.ITALIC
    Tool.STRIKE -> Mark.STRIKE
    Tool.LINK -> Mark.LINK
    else -> null
}

/** The block type a button turns the current block into, or null. */
internal fun kindOf(tool: Tool): BlockKind? = when (tool) {
    Tool.HEADING -> BlockKind.HEADING_2
    Tool.SUBHEADING -> BlockKind.HEADING_3
    Tool.QUOTE -> BlockKind.QUOTE
    Tool.BULLET -> BlockKind.BULLET_ITEM
    Tool.ORDERED -> BlockKind.ORDERED_ITEM
    Tool.CODE -> BlockKind.CODE
    else -> null
}

/**
 * The button's pressed state.
 *
 * A mark button is on when the SELECTION is entirely covered; a block button
 * is on when the block already is that type. Both are what `editor.isActive`
 * answers on the site.
 */
internal fun isToolActive(tool: Tool, block: EditorBlock?, selection: TextRange?): Boolean {
    if (block == null) return false
    kindOf(tool)?.let { return block.kind == it }
    val mark = markOf(tool) ?: return false
    val range = selection ?: return false
    if (range.collapsed) return false
    return Marks.covers(block.marks, range.min, range.max, mark)
}

/**
 * Whether the button can do anything at all right now.
 *
 * A mark with nothing selected cannot be applied — Tiptap would apply it to
 * the caret and make the NEXT typing bold, which this editor deliberately
 * does not do (see [Marks.afterEdit]: a zero-width mark is dropped rather
 * than left to swallow what comes next). ALT only means something on an
 * image. A code block takes no marks at all, because the wire format's
 * codeBlock holds literal text.
 */
internal fun isToolEnabled(tool: Tool, block: EditorBlock?, selection: TextRange?): Boolean {
    if (block == null) return tool == Tool.IMAGE
    if (tool == Tool.ALT) return block.kind == BlockKind.IMAGE
    if (tool == Tool.IMAGE || tool == Tool.RULE) return true
    if (!block.kind.isText) return false
    if (markOf(tool) != null) {
        if (block.kind == BlockKind.CODE) return false
        val range = selection ?: return false
        return !range.collapsed
    }
    return true
}

/**
 * Applies a mark or a block change, returning the new block — or null when
 * the button does something the document cannot express here.
 *
 * A block button TOGGLES: pressing H2 on a heading gives back a paragraph,
 * which is what `toggleHeading` does. Turning a block into a code block drops
 * its marks, because a code block's content is literal by schema — carrying
 * them would produce a document the renderer cannot draw.
 */
internal fun applyTool(tool: Tool, block: EditorBlock, selection: TextRange?): EditorBlock? {
    kindOf(tool)?.let { kind ->
        val next = if (block.kind == kind) BlockKind.PARAGRAPH else kind
        return block.copy(
            kind = next,
            marks = if (next == BlockKind.CODE) emptyList() else block.marks,
        )
    }
    val mark = markOf(tool) ?: return null
    val range = selection ?: return null
    if (range.collapsed) return null
    return block.copy(marks = Marks.toggle(block.marks, range.min, range.max, mark))
}

/**
 * Enter, in the middle of a block.
 *
 * The marks are cut at the split and re-based on the tail, so bolding a word
 * and then pressing Enter inside it leaves both halves bold rather than
 * moving the mark to whatever now sits at those offsets.
 *
 * A heading splits into a PARAGRAPH — pressing Enter at the end of a heading
 * starts the paragraph under it, not a second heading. A list item splits
 * into another item of the same kind, which is what a list is for.
 */
internal fun splitBlock(block: EditorBlock, at: Int, nextId: Long): Pair<EditorBlock, EditorBlock> {
    val cut = at.coerceIn(0, block.text.length)
    val headMarks = block.marks.mapNotNull { it.clip(0, cut) }
    val tailMarks = block.marks.mapNotNull { it.clip(cut, block.text.length)?.shift(-cut) }
    val head = block.copy(text = block.text.substring(0, cut), marks = headMarks)
    val tail = EditorBlock(
        id = nextId,
        kind = when (block.kind) {
            BlockKind.BULLET_ITEM, BlockKind.ORDERED_ITEM, BlockKind.CODE -> block.kind
            else -> BlockKind.PARAGRAPH
        },
        text = block.text.substring(cut),
        marks = tailMarks,
    )
    return head to tail
}

/** Backspace at the start of a block: the two become one, marks and all. */
internal fun mergeBlocks(previous: EditorBlock, block: EditorBlock): EditorBlock {
    val offset = previous.text.length
    return previous.copy(
        text = previous.text + block.text,
        marks = previous.marks + block.marks.map { it.shift(offset) },
    )
}

private fun MarkRange.clip(from: Int, until: Int): MarkRange? {
    val start = start.coerceIn(from, until)
    val end = end.coerceIn(from, until)
    return if (start >= end) null else copy(start = start, end = end)
}

private fun MarkRange.shift(by: Int) = copy(start = start + by, end = end + by)
