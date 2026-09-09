package com.bookween.core.model

import kotlin.random.Random
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Recovering the edit a text field did not report. */
class TextDiffTest {

    @Test
    fun `typing one character at the end`() {
        assertEquals(TextEdit(3, 3, 1), TextDiff.between("abc", "abcd"))
    }

    @Test
    fun `typing one character at the start`() {
        assertEquals(TextEdit(0, 0, 1), TextDiff.between("abc", "xabc"))
    }

    @Test
    fun `backspace in the middle`() {
        assertEquals(TextEdit(1, 2, 0), TextDiff.between("abc", "ac"))
    }

    @Test
    fun `replacing a selection`() {
        // "a-old-b" -> "a-new-b": the common prefix is "a-" and the common
        // suffix is "-b", so "old" became "new".
        assertEquals(TextEdit(2, 5, 3), TextDiff.between("a-old-b", "a-new-b"))
    }

    @Test
    fun `no change reports an empty edit at the end`() {
        val edit = TextDiff.between("abc", "abc")
        assertTrue(edit.isEmpty)
    }

    @Test
    fun `repeated characters do not let the suffix eat the prefix`() {
        // The classic off-by-one: "aa" -> "aaa" has a 2-char prefix AND a
        // 2-char suffix, which would report a removal of -1 characters.
        // Prefix wins, so the reported edit is at the far end of the run.
        // Which "a" was typed is unknowable; what matters is that the edit is
        // in range and, spliced, gives back exactly the new string.
        assertEquals(TextEdit(2, 2, 1), TextDiff.between("aa", "aaa"))
        assertEquals(TextEdit(2, 3, 0), TextDiff.between("aaa", "aa"))
    }

    @Test
    fun `clearing everything`() {
        assertEquals(TextEdit(0, 3, 0), TextDiff.between("abc", ""))
        assertEquals(TextEdit(0, 0, 3), TextDiff.between("", "abc"))
    }

    @Test
    fun `every diff, applied, reproduces the new string`() {
        // The property that matters: whatever the edit is reported as, using
        // it to splice must give back exactly what the field now holds — or
        // the marks are being moved against a document that never existed.
        val random = Random(20260909)
        val alphabet = "abcআবগ "
        repeat(2_000) {
            val old = (0 until random.nextInt(0, 12)).map { alphabet.random(random) }.joinToString("")
            val new = (0 until random.nextInt(0, 12)).map { alphabet.random(random) }.joinToString("")
            val edit = TextDiff.between(old, new)
            val spliced = old.substring(0, edit.from) +
                new.substring(edit.from, edit.from + edit.inserted) +
                old.substring(edit.until)
            assertEquals(new, spliced, "diff of '$old' -> '$new' was $edit")
        }
    }

    @Test
    fun `a mark survives the edit the diff reports`() {
        // "the [river] runs" with river bold; deleting "the " must slide the
        // mark left by four, not leave it over " runs".
        val marks = listOf(MarkRange(4, 9, Mark.BOLD))
        val edit = TextDiff.between("the river runs", "river runs")
        val moved = Marks.afterEdit(marks, edit.from, edit.until, edit.inserted)
        assertEquals(listOf(MarkRange(0, 5, Mark.BOLD)), moved)
    }
}
