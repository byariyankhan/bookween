package com.bookween.feature.write

import com.bookween.core.model.BlockKind
import com.bookween.core.model.EditorBlock
import com.bookween.core.network.DraftDto
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * The diff that decides what a save sends.
 *
 * This is where the partial update actually happens, and the draft route's own
 * comment records what a full body does: a screen that sent every column
 * blanked writers' titles and bodies.
 */
class EditorDocTest {

    private val before = EditorDoc(
        title = "A river",
        primaryCategory = "science",
        topicTags = listOf("rivers"),
        language = "bengali",
        coverImageUrl = "https://cdn/a.webp",
        coverImageCredit = "Ariyan Khan",
        coverImageAlt = "The Padma at dawn",
    )

    @Test
    fun `nothing changed sends nothing at all`() {
        assertTrue(patchBetween(before, before).isEmpty)
    }

    @Test
    fun `one field changed sends one key`() {
        val patch = patchBetween(before, before.copy(title = "A river runs"))
        assertEquals("A river runs", patch.title)
        assertNull(patch.language)
        assertNull(patch.coverImageUrl)
        assertNull(patch.primaryCategory)
        assertFalse(patch.clearCover)
    }

    @Test
    fun `removing every topic sends an empty list, not nothing`() {
        // An empty list IS the change. Treating it as "unset" would leave the
        // chips the writer removed on the row.
        val patch = patchBetween(before, before.copy(topicTags = emptyList()))
        assertEquals(emptyList(), patch.topicTags)
    }

    @Test
    fun `removing the cover clears its credit and its alt with it`() {
        val patch = patchBetween(
            before,
            before.copy(coverImageUrl = null, coverImageCredit = null, coverImageAlt = null),
        )
        assertTrue(patch.clearCover)
        // Never a url beside a clear — the body would carry both for one key.
        assertNull(patch.coverImageUrl)
        assertNull(patch.coverImageAlt)
    }

    @Test
    fun `changing only the alt text does not touch the cover`() {
        val patch = patchBetween(before, before.copy(coverImageAlt = "The Padma at dusk"))
        assertEquals("The Padma at dusk", patch.coverImageAlt)
        assertFalse(patch.clearCover)
        assertNull(patch.coverImageUrl)
    }

    @Test
    fun `a draft with no content still has somewhere to type`() {
        val doc = EditorDoc.from(
            DraftDto(
                id = "d1", title = "", subtitle = null, blocks = emptyList(),
                primaryCategory = null, topicTags = emptyList(), coverImageUrl = null,
                coverImageCredit = null, coverImageAlt = null, language = null,
                visibility = "public", seriesId = null, keywords = emptyList(),
                isPublished = false, updatedAt = "2026-09-09T12:00:00Z",
            ),
        )
        assertEquals(1, doc.blocks.size)
        assertEquals(BlockKind.PARAGRAPH, doc.blocks.single().kind)
    }

    @Test
    fun `a loaded draft keeps every field the editor can change`() {
        val doc = EditorDoc.from(
            DraftDto(
                id = "d1",
                title = "A river",
                subtitle = "old subtitle nobody can edit",
                blocks = listOf(EditorBlock(1L, BlockKind.PARAGRAPH, "runs through it")),
                primaryCategory = "science",
                topicTags = listOf("rivers"),
                coverImageUrl = "https://cdn/a.webp",
                coverImageCredit = "Ariyan Khan",
                coverImageAlt = "The Padma",
                language = "bengali",
                visibility = "members",
                seriesId = "s-1",
                keywords = listOf("padma", "delta"),
                // Already live: the editor's button says "Update".
                isPublished = true,
                updatedAt = "2026-09-09T12:00:00Z",
            ),
        )
        assertEquals("A river", doc.title)
        assertEquals("runs through it", doc.blocks.single().text)
        assertEquals("science", doc.primaryCategory)
        assertEquals(listOf("rivers"), doc.topicTags)
        assertEquals("members", doc.visibility)
        assertEquals("s-1", doc.seriesId)
        assertEquals(listOf("padma", "delta"), doc.keywords)
        assertTrue(doc.isPublished)
        assertEquals("bengali", doc.language)
        assertEquals("The Padma", doc.coverImageAlt)
    }

    @Test
    fun `a new block id is never one already in the document`() {
        val doc = EditorDoc(
            blocks = listOf(
                EditorBlock(3L, BlockKind.PARAGRAPH),
                EditorBlock(7L, BlockKind.PARAGRAPH),
                EditorBlock(5L, BlockKind.PARAGRAPH),
            ),
        )
        assertEquals(8L, doc.nextBlockId())
    }
}
