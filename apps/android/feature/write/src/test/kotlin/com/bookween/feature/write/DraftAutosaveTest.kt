package com.bookween.feature.write

import com.bookween.core.model.BlockKind
import com.bookween.core.model.EditorBlock
import com.bookween.core.network.SaveDraftResult
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * The debounce, and the promise that a draft is never lost quietly.
 *
 * These run on a virtual clock, so "two seconds" costs nothing and the tests
 * assert the actual number rather than a fudge factor around it.
 */
class DraftAutosaveTest {

    private val source = FakeWriteSource()
    private val statuses = mutableListOf<SaveStatus>()
    private val outcomes = mutableListOf<SaveOutcome>()

    private fun kotlinx.coroutines.CoroutineScope.autosave() = DraftAutosave(
        scope = this,
        source = source,
        draftId = "0198-draft",
        onStatus = { statuses += it },
        onOutcome = { outcomes += it },
    )

    @Test
    fun `nothing is sent before two seconds, and one thing after`() = runTest {
        val autosave = autosave()
        autosave.schedule(DraftPatch(title = "A river"))
        advanceTimeBy(1_999)
        runCurrent()
        assertEquals(0, source.saves.size, "sent early")
        advanceTimeBy(2)
        runCurrent()
        assertEquals(1, source.saves.size)
        assertEquals("A river", source.saves.single().title)
    }

    @Test
    fun `three keystrokes are one request, carrying the last text`() = runTest {
        val autosave = autosave()
        autosave.schedule(DraftPatch(title = "A"))
        advanceTimeBy(500)
        autosave.schedule(DraftPatch(title = "A r"))
        advanceTimeBy(500)
        autosave.schedule(DraftPatch(title = "A river"))
        advanceTimeBy(2_100)
        runCurrent()
        assertEquals(1, source.saves.size)
        assertEquals("A river", source.saves.single().title)
    }

    @Test
    fun `only the keys that changed are in the body`() = runTest {
        // The whole reason the endpoint is a partial update: a body carrying
        // every column blanked writers' articles.
        val autosave = autosave()
        autosave.schedule(DraftPatch(language = "bengali"))
        advanceTimeBy(2_100)
        runCurrent()
        val body = source.saves.single()
        assertEquals("bengali", body.language)
        assertEquals(null, body.title)
        assertEquals(null, body.blocks)
        assertEquals(null, body.coverImageUrl)
        assertEquals(false, body.clearCover)
    }

    @Test
    fun `flush sends now and does not wait for the timer`() = runTest {
        val autosave = autosave()
        autosave.schedule(DraftPatch(title = "Half a thought"))
        autosave.flush()
        runCurrent()
        assertEquals(1, source.saves.size)
        assertEquals("Half a thought", source.saves.single().title)
    }

    @Test
    fun `flush with nothing pending sends nothing`() = runTest {
        autosave().flush()
        runCurrent()
        assertEquals(0, source.saves.size)
    }

    @Test
    fun `a failed save keeps its patch and says why`() = runTest {
        // The one behaviour deliberately not ported: the web swallows this and
        // flips to "Saved" while the writing goes nowhere.
        source.save = SaveDraftResult.Offline("no route to host")
        val autosave = autosave()
        autosave.schedule(DraftPatch(title = "A river"))
        advanceTimeBy(2_100)
        runCurrent()

        val failed = statuses.last()
        assertIs<SaveStatus.Failed>(failed)
        assertEquals(DraftAutosave.OFFLINE, failed.message)
        assertTrue(SaveStatus.Saved !in statuses, "claimed to be saved while offline")
        assertTrue(autosave.hasPendingWork, "the writing was dropped")
    }

    @Test
    fun `retries stop rather than waking the radio all afternoon`() = runTest {
        source.save = SaveDraftResult.Offline("no route to host")
        val autosave = autosave()
        autosave.schedule(DraftPatch(title = "A river"))
        // The first send, then five backoffs: 5s, 10s, 20s, 40s, 80s.
        advanceTimeBy(2_100 + 5_000 + 10_000 + 20_000 + 40_000 + 80_000 + 1_000)
        runCurrent()
        assertEquals(1 + DraftAutosave.MAX_RETRIES, source.saves.size)

        // And then it is quiet. An hour later, still quiet.
        advanceTimeBy(3_600_000)
        runCurrent()
        assertEquals(1 + DraftAutosave.MAX_RETRIES, source.saves.size)
        // Nothing is lost by stopping: the patch is still due.
        assertTrue(autosave.hasPendingWork)
    }

    @Test
    fun `an edit after a failure starts the retries over`() = runTest {
        source.save = SaveDraftResult.Offline("no route to host")
        val autosave = autosave()
        autosave.schedule(DraftPatch(title = "A river"))
        advanceTimeBy(2_100 + 5_000 + 10_000 + 20_000 + 40_000 + 80_000 + 1_000)
        runCurrent()
        val spent = source.saves.size

        source.save = SaveDraftResult.Saved("2026-09-09T12:00:00Z")
        autosave.schedule(DraftPatch(title = "A river runs"))
        advanceTimeBy(2_100)
        runCurrent()
        assertEquals(spent + 1, source.saves.size)
        assertEquals(SaveStatus.Saved, statuses.last())
    }

    @Test
    fun `a failure retries itself once the clock moves on`() = runTest {
        source.save = SaveDraftResult.Offline("no route to host")
        val autosave = autosave()
        autosave.schedule(DraftPatch(title = "A river"))
        advanceTimeBy(2_100)
        runCurrent()
        assertEquals(1, source.saves.size)

        // A writer who typed a sentence and put the phone down on a train gets
        // their words saved when the signal comes back.
        source.save = SaveDraftResult.Saved("2026-09-09T12:00:00Z")
        advanceTimeBy(5_100)
        runCurrent()
        assertEquals(2, source.saves.size)
        assertEquals(SaveStatus.Saved, statuses.last())
        assertTrue(!autosave.hasPendingWork)
    }

    @Test
    fun `a 403 is the verification wall, not an error to retry`() = runTest {
        source.save = SaveDraftResult.NotAllowed("Only verified writers can write articles.")
        val autosave = autosave()
        autosave.schedule(DraftPatch(title = "A river"))
        advanceTimeBy(2_100)
        runCurrent()
        assertEquals<List<SaveOutcome>>(
            listOf(SaveOutcome.NotWriter("Only verified writers can write articles.")),
            outcomes,
        )
    }

    @Test
    fun `a 401 signs the writer out rather than retrying forever`() = runTest {
        source.save = SaveDraftResult.NotAuthenticated
        val autosave = autosave()
        autosave.schedule(DraftPatch(title = "A river"))
        advanceTimeBy(2_100)
        runCurrent()
        assertEquals<List<SaveOutcome>>(listOf(SaveOutcome.SignedOut), outcomes)
        // And it does NOT re-arm: an expired session does not fix itself.
        advanceTimeBy(10_000)
        runCurrent()
        assertEquals(1, source.saves.size)
    }

    @Test
    fun `typing during a save is not lost when the save comes back`() = runTest {
        val autosave = autosave()
        autosave.schedule(DraftPatch(title = "one"))
        advanceTimeBy(2_100)
        autosave.schedule(DraftPatch(title = "one two"))
        runCurrent()
        advanceTimeBy(2_100)
        runCurrent()
        assertEquals(listOf("one", "one two"), source.saves.map { it.title })
        assertTrue(!autosave.hasPendingWork)
    }

    @Test
    fun `a cover set after a clear cancels the clear`() {
        val patch = DraftPatch(clearCover = true)
            .merge(DraftPatch(coverImageUrl = "https://cdn/new.webp"))
        assertEquals("https://cdn/new.webp", patch.coverImageUrl)
        assertTrue(!patch.clearCover, "would send a url and a null for the same key")
    }

    @Test
    fun `a clear after a set drops the set`() {
        val patch = DraftPatch(coverImageUrl = "https://cdn/old.webp", coverImageAlt = "a river")
            .merge(DraftPatch(clearCover = true))
        assertNull(patch.coverImageUrl)
        assertNull(patch.coverImageAlt)
        assertTrue(patch.clearCover)
    }

    @Test
    fun `blocks travel whole, not as a diff`() = runTest {
        val blocks = listOf(
            EditorBlock(1L, BlockKind.HEADING_2, "A river"),
            EditorBlock(2L, BlockKind.PARAGRAPH, "runs through it"),
        )
        val autosave = autosave()
        autosave.schedule(DraftPatch(blocks = blocks))
        advanceTimeBy(2_100)
        runCurrent()
        assertEquals(blocks, source.saves.single().blocks)
    }
}
