package com.bookween.core.model

import com.bookween.core.model.ScriptRuns.Script
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * The rule these protect: every Bengali codepoint must end up in a BENGALI run,
 * because a Bengali codepoint drawn in the Latin face is not missing on screen —
 * it is silently drawn by the device's system font, 12% wider, and nobody
 * notices until a reader does.
 */
class ScriptRunsTest {

    private fun scripts(text: String) = ScriptRuns.split(text).map { it.script }
    private fun texts(text: String) = ScriptRuns.split(text).map { it.text }

    @Test
    fun `nothing is lost — the runs always rebuild the input`() {
        // The property that matters more than any individual split: this is a
        // partition, not a transformation.
        val samples = listOf(
            "",
            "hello",
            "বাংলা",
            "বাংলা ভাষার একটি দীর্ঘ বাক্য।",
            "নদী (Padma) বড়",
            "Bookween — বইউইন",
            "১২৩ 456 ৭৮৯",
            "  \n\t  ",
            "…",
            "র‍্য",
            "emoji 🇧🇩 and বাংলা",
            "a😀b",
        )
        for (sample in samples) {
            assertEquals(sample, ScriptRuns.split(sample).joinToString("") { it.text },
                "runs did not rebuild: $sample")
        }
    }

    @Test
    fun `pure Bengali is one run`() {
        assertEquals(listOf(Script.BENGALI), scripts("বাংলা ভাষার একটি দীর্ঘ বাক্য।"))
    }

    @Test
    fun `pure English is one run`() {
        assertEquals(listOf(Script.LATIN), scripts("A long English sentence, with punctuation."))
    }

    @Test
    fun `a space does not end a Bengali run`() {
        // The whole point of treating neutrals as belonging to the surrounding
        // run: otherwise one Bengali sentence becomes a dozen spans and every
        // space is a chance to switch face mid-line.
        assertEquals(1, ScriptRuns.split("বাংলা ভাষা এবং সাহিত্য").size)
    }

    @Test
    fun `the danda stays with the Bengali sentence it ends`() {
        // U+0964 lives in the Devanagari block but ends a Bengali sentence.
        // Treated as Latin it would split the last word from its full stop.
        assertEquals(listOf(Script.BENGALI), scripts("এটি একটি বাক্য।"))
        assertEquals(listOf("এটি একটি বাক্য।"), texts("এটি একটি বাক্য।"))
    }

    @Test
    fun `mixed text splits where the writing system changes`() {
        val runs = ScriptRuns.split("নদী Padma বড়")
        assertEquals(listOf(Script.BENGALI, Script.LATIN, Script.BENGALI), runs.map { it.script })
        // The space before "Padma" belongs to the Bengali that precedes it; the
        // space after belongs to "Padma". A boundary never lands mid-word.
        assertEquals(listOf("নদী ", "Padma ", "বড়"), runs.map { it.text })
    }

    @Test
    fun `Bengali digits are Bengali, ASCII digits are not their own run`() {
        // ০-৯ are inside the Bengali block and must be drawn by the Bengali
        // face; 0-9 are neutral and join whatever surrounds them.
        assertEquals(listOf(Script.BENGALI), scripts("১২৩"))
        assertEquals(listOf(Script.BENGALI), scripts("পৃষ্ঠা 42"))
    }

    @Test
    fun `a zero-width joiner never becomes a boundary`() {
        // র + ZWJ + ্ + য is the র‍্য cluster. Split at the joiner and a
        // different, visibly wrong shape is drawn.
        val text = "র‍্য"
        assertEquals(listOf(Script.BENGALI), scripts(text))
        assertEquals(listOf(text), texts(text))
    }

    @Test
    fun `a joiner between scripts does not strand itself in its own run`() {
        val runs = ScriptRuns.split("ab‌বাংলা")
        assertTrue(runs.none { it.text == "‌" }, "the joiner became a run of its own: $runs")
        assertEquals("ab‌বাংলা", runs.joinToString("") { it.text })
    }

    @Test
    fun `text with no script at all is drawn in the Latin face`() {
        // "..." and "   " have no writing system. The web draws them in the
        // first family of the stack, which covers ASCII.
        assertEquals(listOf(Script.LATIN), scripts("…"))
        assertEquals(listOf(Script.LATIN), scripts("   "))
    }

    @Test
    fun `astral characters are read as codepoints, not as surrogate halves`() {
        // Iterating by Char instead of by codepoint cuts a surrogate pair in
        // half. The first version of this test looked for a one-character run
        // holding a lone surrogate, and a deliberately broken build PASSED it:
        // in "a😀b" the halves stay inside one run, so nothing looks wrong.
        //
        // "বাংলা😀" is the case that actually breaks. The emoji's real codepoint
        // is a symbol — neutral, so it stays in the Bengali run — while a LONE
        // low surrogate is typed SURROGATE and reads as Latin. A Char-wise loop
        // therefore ends the Bengali run on the high half and opens a Latin one
        // on the low half, splitting the pair across two runs.
        for (sample in listOf("a😀b", "বাংলা😀", "😀বাংলা", "নদী😀Padma")) {
            val runs = ScriptRuns.split(sample)
            assertEquals(sample, runs.joinToString("") { it.text })
            for (run in runs) {
                assertFalse(run.text.first().isLowSurrogate(),
                    "a run starts on the low half of a surrogate pair: $runs")
                assertFalse(run.text.last().isHighSurrogate(),
                    "a run ends on the high half of a surrogate pair: $runs")
            }
        }
    }

    @Test
    fun `every Bengali codepoint in a mixed string lands in a Bengali run`() {
        // The invariant, stated directly and checked over the whole block
        // rather than over a handful of examples.
        val sample = buildString {
            append("intro ")
            for (cp in 0x0980..0x09FE) appendCodePoint(cp)
            append(" outro")
        }
        for (run in ScriptRuns.split(sample)) {
            if (run.script != Script.BENGALI) {
                var i = 0
                while (i < run.text.length) {
                    val cp = run.text.codePointAt(i)
                    assertFalse(cp in 0x0980..0x09FE,
                        "U+%04X was left in a %s run".format(cp, run.script))
                    i += Character.charCount(cp)
                }
            }
        }
    }

    @Test
    fun `containsBengali is honest about both answers`() {
        assertTrue(ScriptRuns.containsBengali("বাংলার নদী"))
        assertTrue(ScriptRuns.containsBengali("mostly English with একটি word"))
        assertFalse(ScriptRuns.containsBengali("English only, with punctuation — and dashes."))
        assertFalse(ScriptRuns.containsBengali(""))
        // U+0964, the danda, is Devanagari. It is not evidence of Bengali.
        assertFalse(ScriptRuns.containsBengali("।"))
    }

    @Test
    fun `a real article's opening splits the way the web draws it`() {
        // The shape of a Bookween article: Bengali prose with a Latin proper
        // noun and a number in it.
        val runs = ScriptRuns.split("পদ্মা নদী বাংলাদেশের (Bangladesh) সবচেয়ে বড় নদী, দৈর্ঘ্য 120 কিলোমিটার।")
        assertEquals("পদ্মা নদী বাংলাদেশের (Bangladesh) সবচেয়ে বড় নদী, দৈর্ঘ্য 120 কিলোমিটার।",
            runs.joinToString("") { it.text })
        assertEquals(3, runs.size, "expected Bengali / Latin / Bengali, got ${runs.map { it.script }}")
        assertEquals(listOf(Script.BENGALI, Script.LATIN, Script.BENGALI), runs.map { it.script })
    }
}
