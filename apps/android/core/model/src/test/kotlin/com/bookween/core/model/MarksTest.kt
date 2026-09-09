package com.bookween.core.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * Keeping bold on the word it was put on.
 *
 * Every one of these is a way a rich-text editor corrupts a document without
 * saying anything: a mark that drifts a character, one that survives the text
 * it covered, one that swallows what is typed after it. They are arithmetic,
 * so they are tested as arithmetic rather than by tapping at a screen.
 */
class MarksTest {

    private fun bold(start: Int, end: Int) = MarkRange(start, end, Mark.BOLD)

    // ---- following an edit ----

    @Test
    fun `text typed before a mark pushes it along`() {
        // "hello world", bold on "world"
        val moved = Marks.afterEdit(listOf(bold(6, 11)), from = 0, until = 0, inserted = 3)

        assertEquals(listOf(bold(9, 14)), moved)
    }

    @Test
    fun `text typed after a mark leaves it alone`() {
        assertEquals(listOf(bold(0, 5)), Marks.afterEdit(listOf(bold(0, 5)), 5, 5, 6))
    }

    @Test
    fun `text typed inside a mark grows it`() {
        // Typing in the middle of a bold word keeps the whole word bold, which
        // is what a reader expects and what every editor does.
        assertEquals(listOf(bold(0, 8)), Marks.afterEdit(listOf(bold(0, 5)), 2, 2, 3))
    }

    @Test
    fun `deleting before a mark pulls it back`() {
        assertEquals(listOf(bold(3, 8)), Marks.afterEdit(listOf(bold(6, 11)), 0, 3, 0))
    }

    @Test
    fun `deleting through a mark shortens it`() {
        // "hello world" with "world" bold; delete "hello w"
        assertEquals(listOf(bold(0, 4)), Marks.afterEdit(listOf(bold(6, 11)), 0, 7, 0))
    }

    /**
     * The one that matters most. A mark left behind as a zero-width range
     * would re-apply itself to whatever the reader typed in its place — the
     * editor appearing to decide on its own that a new word is bold.
     */
    @Test
    fun `a mark whose text is entirely deleted goes with it`() {
        assertEquals(emptyList(), Marks.afterEdit(listOf(bold(6, 11)), 6, 11, 0))
        assertEquals(emptyList(), Marks.afterEdit(listOf(bold(6, 11)), 0, 20, 0))
    }

    @Test
    fun `replacing a stretch moves the marks after it by the difference`() {
        // Select "hello" and type "hi": three characters shorter.
        assertEquals(listOf(bold(3, 8)), Marks.afterEdit(listOf(bold(6, 11)), 0, 5, 2))
    }

    @Test
    fun `several marks all move together`() {
        val marks = listOf(bold(0, 5), MarkRange(6, 11, Mark.ITALIC))

        val moved = Marks.afterEdit(marks, 0, 0, 2)

        assertEquals(listOf(bold(2, 7), MarkRange(8, 13, Mark.ITALIC)), moved)
    }

    /**
     * Both edges of the sticky-mark bug, which the first version of this
     * arithmetic had on one side: typing at either boundary of a bold word
     * must produce plain text, not bold.
     */
    @Test
    fun `typing at either edge of a mark stays outside it`() {
        // Immediately before: the mark moves out of the way.
        assertEquals(listOf(bold(2, 7)), Marks.afterEdit(listOf(bold(0, 5)), 0, 0, 2))
        // Immediately after: the mark stays where it is.
        assertEquals(listOf(bold(0, 5)), Marks.afterEdit(listOf(bold(0, 5)), 5, 5, 2))
    }

    // ---- applying and removing ----

    @Test
    fun `applying a mark to a plain stretch marks it`() {
        assertEquals(listOf(bold(0, 5)), Marks.toggle(emptyList(), 0, 5, Mark.BOLD))
    }

    /**
     * Two bold stretches that touch are one bold stretch. Kept apart they
     * would multiply every time a reader extended a word, and the wire format
     * would carry a dozen identical adjacent runs.
     */
    @Test
    fun `extending a mark merges rather than adding a second`() {
        assertEquals(listOf(bold(0, 9)), Marks.toggle(listOf(bold(0, 5)), 5, 9, Mark.BOLD))
        assertEquals(listOf(bold(0, 9)), Marks.toggle(listOf(bold(4, 9)), 0, 4, Mark.BOLD))
    }

    @Test
    fun `applying it again to something already marked removes it`() {
        assertEquals(emptyList(), Marks.toggle(listOf(bold(0, 5)), 0, 5, Mark.BOLD))
    }

    @Test
    fun `un-marking the middle leaves the two ends`() {
        assertEquals(
            listOf(bold(0, 2), bold(7, 10)),
            Marks.toggle(listOf(bold(0, 10)), 2, 7, Mark.BOLD),
        )
    }

    @Test
    fun `bold and italic live on the same words without disturbing each other`() {
        val both = Marks.toggle(listOf(bold(0, 5)), 0, 5, Mark.ITALIC)

        assertEquals(2, both.size)
        assertTrue(Marks.covers(both, 0, 5, Mark.BOLD))
        assertTrue(Marks.covers(both, 0, 5, Mark.ITALIC))
    }

    /** A link with a different target replaces the old one over the overlap. */
    @Test
    fun `a second link over the first wins where they overlap`() {
        val first = MarkRange(0, 10, Mark.LINK, "https://a.example")
        val result = Marks.toggle(listOf(first), 4, 10, Mark.LINK, "https://b.example")

        assertEquals(
            listOf(
                MarkRange(0, 4, Mark.LINK, "https://a.example"),
                MarkRange(4, 10, Mark.LINK, "https://b.example"),
            ),
            result,
        )
    }

    @Test
    fun `an empty selection changes nothing`() {
        assertEquals(listOf(bold(0, 5)), Marks.toggle(listOf(bold(0, 5)), 3, 3, Mark.ITALIC))
    }

    // ---- runs, which is what goes on the wire ----

    @Test
    fun `plain text is one run`() {
        assertEquals(listOf(Inline("hello world")), Marks.runs("hello world", emptyList()))
    }

    @Test
    fun `a mark in the middle splits the text into three`() {
        val runs = Marks.runs("hello world!", listOf(bold(6, 11)))

        assertEquals(
            listOf(
                Inline("hello "),
                Inline("world", setOf(Mark.BOLD)),
                Inline("!"),
            ),
            runs,
        )
    }

    @Test
    fun `overlapping marks produce a run for each distinct set`() {
        val runs = Marks.runs(
            "abcdef",
            listOf(bold(0, 4), MarkRange(2, 6, Mark.ITALIC)),
        )

        assertEquals(
            listOf(
                Inline("ab", setOf(Mark.BOLD)),
                Inline("cd", setOf(Mark.BOLD, Mark.ITALIC)),
                Inline("ef", setOf(Mark.ITALIC)),
            ),
            runs,
        )
    }

    @Test
    fun `a link run carries its target beside the mark`() {
        val runs = Marks.runs("read this", listOf(MarkRange(5, 9, Mark.LINK, "https://bookween.com")))

        assertEquals(Inline("read "), runs[0])
        assertEquals(setOf(Mark.LINK), runs[1].marks)
        assertEquals("https://bookween.com", runs[1].link)
    }

    @Test
    fun `empty text has no runs at all`() {
        assertEquals(emptyList(), Marks.runs("", listOf(bold(0, 5))))
    }

    /**
     * Bengali. A vowel sign is its own index in a Kotlin string, so a mark
     * placed across a syllable must not split it in a way that changes the
     * text — the runs must still concatenate back to exactly what was typed.
     */
    @Test
    fun `runs always reassemble into the original text, Bengali included`() {
        val text = "নদীর কথা বলি। Rivers, and what they carry."
        val marks = listOf(bold(0, 4), MarkRange(9, 13, Mark.ITALIC), MarkRange(14, 20, Mark.CODE))

        val rebuilt = Marks.runs(text, marks).joinToString("") { it.text }

        assertEquals(text, rebuilt)
    }

    /**
     * The property that has to hold after any sequence of edits: the marks
     * still describe stretches that exist. This walks a document through a
     * hundred pseudo-random edits and checks it every time.
     */
    @Test
    fun `no sequence of edits can leave a mark outside the text`() {
        var text = "the quick brown fox jumps over the lazy dog"
        var marks = listOf(bold(4, 9), MarkRange(10, 15, Mark.ITALIC), MarkRange(20, 25, Mark.LINK, "https://x.example"))
        // Deterministic, so a failure is reproducible.
        var seed = 12345L
        fun next(bound: Int): Int {
            seed = (seed * 6364136223846793005L + 1442695040888963407L)
            return ((seed ushr 33).toInt() and Int.MAX_VALUE) % maxOf(1, bound)
        }

        repeat(100) {
            val from = next(text.length + 1)
            val until = minOf(text.length, from + next(6))
            val insert = "x".repeat(next(4))
            marks = Marks.afterEdit(marks, from, until, insert.length)
            text = text.substring(0, from) + insert + text.substring(until)

            for (mark in marks) {
                assertTrue(mark.start >= 0, "mark started before the text: $mark")
                assertTrue(mark.end <= text.length, "mark ran past the text: $mark in ${text.length} chars")
                assertTrue(mark.start < mark.end, "an empty mark survived: $mark")
            }
            // And the runs still rebuild the text exactly.
            assertEquals(text, Marks.runs(text, marks).joinToString("") { it.text })
        }
    }
}
