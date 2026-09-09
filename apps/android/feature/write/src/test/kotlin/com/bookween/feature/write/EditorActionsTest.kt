package com.bookween.feature.write

import androidx.compose.ui.text.TextRange
import com.bookween.core.model.BlockKind
import com.bookween.core.model.EditorBlock
import com.bookween.core.model.Mark
import com.bookween.core.model.MarkRange
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** What each button does, tested where it can be tested exhaustively. */
class EditorActionsTest {

    private val paragraph = EditorBlock(1L, BlockKind.PARAGRAPH, "the river runs deep")

    @Test
    fun `bold applies to the selection and nothing else`() {
        val result = applyTool(Tool.BOLD, paragraph, TextRange(4, 9))
        assertEquals(listOf(MarkRange(4, 9, Mark.BOLD)), result?.marks)
    }

    @Test
    fun `bold on something already bold removes it`() {
        val bold = paragraph.copy(marks = listOf(MarkRange(4, 9, Mark.BOLD)))
        assertEquals(emptyList(), applyTool(Tool.BOLD, bold, TextRange(4, 9))?.marks)
    }

    @Test
    fun `a mark with nothing selected does nothing at all`() {
        // Tiptap would apply it to the caret and make the NEXT typing bold.
        // This editor drops zero-width marks, so the button is simply off.
        assertNull(applyTool(Tool.BOLD, paragraph, TextRange(4, 4)))
        assertNull(applyTool(Tool.BOLD, paragraph, null))
        assertFalse(isToolEnabled(Tool.BOLD, paragraph, TextRange(4, 4)))
        assertTrue(isToolEnabled(Tool.BOLD, paragraph, TextRange(4, 9)))
    }

    @Test
    fun `a block button toggles back to a paragraph`() {
        val heading = applyTool(Tool.HEADING, paragraph, null)
        assertEquals(BlockKind.HEADING_2, heading?.kind)
        assertEquals(BlockKind.PARAGRAPH, applyTool(Tool.HEADING, heading!!, null)?.kind)
    }

    @Test
    fun `turning a block into code drops its marks`() {
        // A code block's content is literal by schema. Carrying marks into it
        // would produce a document the renderer cannot draw.
        val bold = paragraph.copy(marks = listOf(MarkRange(4, 9, Mark.BOLD)))
        val code = applyTool(Tool.CODE, bold, null)
        assertEquals(BlockKind.CODE, code?.kind)
        assertEquals(emptyList(), code?.marks)
        assertFalse(isToolEnabled(Tool.BOLD, code!!, TextRange(0, 5)))
    }

    @Test
    fun `ALT is only for an image, and only an image`() {
        assertFalse(isToolEnabled(Tool.ALT, paragraph, null))
        val image = EditorBlock(2L, BlockKind.IMAGE, src = "https://cdn/x.webp")
        assertTrue(isToolEnabled(Tool.ALT, image, null))
        // …and nothing else works on one.
        assertFalse(isToolEnabled(Tool.HEADING, image, null))
        assertFalse(isToolEnabled(Tool.BOLD, image, TextRange(0, 1)))
    }

    @Test
    fun `an image and a rule can always be inserted`() {
        assertTrue(isToolEnabled(Tool.IMAGE, paragraph, null))
        assertTrue(isToolEnabled(Tool.RULE, paragraph, null))
    }

    @Test
    fun `the pressed state answers the same question the site asks`() {
        val bold = paragraph.copy(marks = listOf(MarkRange(4, 9, Mark.BOLD)))
        assertTrue(isToolActive(Tool.BOLD, bold, TextRange(4, 9)))
        assertTrue(isToolActive(Tool.BOLD, bold, TextRange(5, 8)))
        assertFalse(isToolActive(Tool.BOLD, bold, TextRange(4, 12)))
        assertFalse(isToolActive(Tool.BOLD, bold, TextRange(4, 4)))
        assertTrue(isToolActive(Tool.HEADING, paragraph.copy(kind = BlockKind.HEADING_2), null))
    }

    @Test
    fun `splitting keeps both halves of a mark on their own words`() {
        // "the [river] runs deep" split inside the bold word: both halves stay
        // bold, rather than the mark staying at 4..9 over new text.
        val bold = paragraph.copy(marks = listOf(MarkRange(4, 9, Mark.BOLD)))
        val (head, tail) = splitBlock(bold, at = 7, nextId = 2L)
        assertEquals("the riv", head.text)
        assertEquals("er runs deep", tail.text)
        assertEquals(listOf(MarkRange(4, 7, Mark.BOLD)), head.marks)
        assertEquals(listOf(MarkRange(0, 2, Mark.BOLD)), tail.marks)
    }

    @Test
    fun `a heading splits into a paragraph, a list item into another item`() {
        val heading = EditorBlock(1L, BlockKind.HEADING_2, "A title")
        assertEquals(BlockKind.PARAGRAPH, splitBlock(heading, 7, 2L).second.kind)
        val item = EditorBlock(1L, BlockKind.BULLET_ITEM, "one")
        assertEquals(BlockKind.BULLET_ITEM, splitBlock(item, 3, 2L).second.kind)
        val ordered = EditorBlock(1L, BlockKind.ORDERED_ITEM, "one")
        assertEquals(BlockKind.ORDERED_ITEM, splitBlock(ordered, 3, 2L).second.kind)
    }

    @Test
    fun `splitting at either end leaves an empty half rather than losing text`() {
        val (head, tail) = splitBlock(paragraph, at = 0, nextId = 2L)
        assertEquals("", head.text)
        assertEquals(paragraph.text, tail.text)
        val (head2, tail2) = splitBlock(paragraph, at = paragraph.text.length, nextId = 2L)
        assertEquals(paragraph.text, head2.text)
        assertEquals("", tail2.text)
    }

    @Test
    fun `merging back re-bases the second block's marks`() {
        val first = EditorBlock(1L, BlockKind.PARAGRAPH, "the river ")
        val second = EditorBlock(
            2L,
            BlockKind.PARAGRAPH,
            "runs deep",
            marks = listOf(MarkRange(0, 4, Mark.BOLD)),
        )
        val merged = mergeBlocks(first, second)
        assertEquals("the river runs deep", merged.text)
        assertEquals(listOf(MarkRange(10, 14, Mark.BOLD)), merged.marks)
        // The surviving block keeps the FIRST one's id, so the field the
        // caret is in does not get recreated under it.
        assertEquals(1L, merged.id)
    }

    @Test
    fun `every ordered item is numbered by its place in its own run`() {
        val blocks = listOf(
            EditorBlock(1L, BlockKind.PARAGRAPH, "before"),
            EditorBlock(2L, BlockKind.ORDERED_ITEM, "one"),
            EditorBlock(3L, BlockKind.ORDERED_ITEM, "two"),
            EditorBlock(4L, BlockKind.PARAGRAPH, "between"),
            EditorBlock(5L, BlockKind.ORDERED_ITEM, "one again"),
        )
        assertEquals(0, orderedOrdinal(blocks, 0))
        assertEquals(1, orderedOrdinal(blocks, 1))
        assertEquals(2, orderedOrdinal(blocks, 2))
        // A new list starts at one, not at three.
        assertEquals(1, orderedOrdinal(blocks, 4))
    }
}
