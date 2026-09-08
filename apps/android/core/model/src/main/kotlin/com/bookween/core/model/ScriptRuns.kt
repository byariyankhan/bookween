package com.bookween.core.model

/**
 * Splitting text into Bengali and non-Bengali runs, so each can be drawn in the
 * face the web draws it in.
 *
 * ## Why this exists at all
 *
 * The web resolves Bengali through CSS per-glyph fallback. `--font-serif` is a
 * stack — Source Serif 4, then Noto Serif Bengali, then Georgia — and the
 * browser reaches past the first face for any codepoint it does not cover.
 * Source Serif 4 covers no Bengali at all, so every Bengali article on
 * bookween.com is drawn by Noto Serif Bengali, one glyph at a time, with no
 * markup saying so.
 *
 * **Compose has no equivalent, and its lookalike is not one.**
 * `FontFamily(Font(latin), Font(bengali))` reads like a fallback chain and is
 * not: it is a weight/style match list that resolves to exactly ONE typeface
 * (`FontListFontFamilyTypefaceAdapter` matches, then takes the first that
 * loads). Codepoints missing from the chosen face fall through to the SYSTEM
 * chain instead — and on API 26+ that does not draw tofu, which would at least
 * be obvious. It silently borrows the device's system Bengali face, and because
 * AOSP gates Noto Serif Bengali behind `fallbackFor="serif"`, a reading surface
 * gets the SANS. Measured against the real faces: body text advances grow
 * 12.2%, and a Bengali paragraph at the 342px mobile measure goes from five
 * lines to six. Nothing is missing on screen; it is just the wrong typeface,
 * set wider, in the product whose readers are Bengali-first.
 *
 * `Typeface.CustomFallbackBuilder` would do the real thing, but it is API 29
 * and this app's minSdk is 26 — it would ship broken to Android 8, 8.1 and 9 —
 * and it collapses a family to a single typeface, losing weight selection.
 *
 * So the split is made explicitly, here, before any of it reaches Compose. Each
 * run is then drawn with its own `SpanStyle(fontFamily = …)`. That works
 * unchanged from API 26 to 36, needs no hidden API and no `SDK_INT` branch, and
 * keeps Compose's weight matching intact.
 *
 * This lives in `:core:model` — a plain JVM module — on purpose: it is the rule
 * that protects the reading face for most of Bookween's readers, so it is worth
 * testing exhaustively, and here that costs no device and no emulator.
 */
object ScriptRuns {

    /** A stretch of text to be drawn in one face. */
    data class Run(val text: String, val script: Script)

    enum class Script {
        /** Bengali: drawn in Noto Sans Bengali or Noto Serif Bengali. */
        BENGALI,

        /** Everything else: drawn in Inter or Source Serif 4, as the web does. */
        LATIN,
    }

    // The Bengali block. U+09FF is unassigned, so the range stops at U+09FE.
    private const val BENGALI_FIRST = 0x0980
    private const val BENGALI_LAST = 0x09FE

    // Zero-width non-joiner and joiner. Bengali conjuncts are spelled with
    // these, and a run boundary that lands on one changes the shape that is
    // drawn: র + U+200D + ্ + য is র‍্য, and without the joiner it is a
    // different, visibly wrong cluster. They belong to whichever run surrounds
    // them, never to a run of their own.
    private const val ZWNJ = 0x200C
    private const val ZWJ = 0x200D

    /**
     * Split [text] into consecutive runs, preserving every character.
     *
     * Concatenating the runs always reproduces the input exactly — there is no
     * normalisation, no trimming and nothing dropped.
     *
     * Script-neutral characters — spaces, ASCII punctuation and digits, the
     * danda (U+0964) that Bengali sentences end with, quotation marks, em
     * dashes — do not start a run of their own. They join whichever run
     * precedes them, so a boundary never lands inside a word or between a word
     * and the punctuation attached to it. In "নদী (Padma) বড়" the parentheses
     * and the space before them stay with the Bengali, the Latin word is its
     * own run, and the split is where the writing system actually changes.
     */
    fun split(text: String): List<Run> {
        if (text.isEmpty()) return emptyList()

        val runs = mutableListOf<Run>()
        val current = StringBuilder()
        var currentScript: Script? = null

        var index = 0
        while (index < text.length) {
            val codePoint = text.codePointAt(index)
            val width = Character.charCount(codePoint)
            val script = scriptOf(codePoint)

            if (script != null && currentScript != null && script != currentScript) {
                runs += Run(current.toString(), currentScript)
                current.setLength(0)
            }
            if (script != null) currentScript = script

            current.appendRange(text, index, index + width)
            index += width
        }

        if (current.isNotEmpty()) {
            // A string of nothing but neutrals — "..." or "   " — has no script
            // of its own. It is drawn in the Latin face, which is what the web
            // does with it too: the first family in the stack covers ASCII.
            runs += Run(current.toString(), currentScript ?: Script.LATIN)
        }
        return runs
    }

    /** True when [text] contains at least one Bengali codepoint. */
    fun containsBengali(text: String): Boolean {
        var index = 0
        while (index < text.length) {
            val codePoint = text.codePointAt(index)
            if (codePoint in BENGALI_FIRST..BENGALI_LAST) return true
            index += Character.charCount(codePoint)
        }
        return false
    }

    /**
     * The script a codepoint belongs to, or null when it belongs to whichever
     * run it finds itself in.
     */
    private fun scriptOf(codePoint: Int): Script? = when {
        codePoint == ZWNJ || codePoint == ZWJ -> null
        codePoint in BENGALI_FIRST..BENGALI_LAST -> Script.BENGALI
        // Everything neutral — whitespace, ASCII and general punctuation, the
        // danda, symbols, ASCII digits — is deliberately null rather than
        // LATIN. Making it LATIN would end a Bengali run at every space and
        // scatter one sentence across a dozen spans.
        isNeutral(codePoint) -> null
        else -> Script.LATIN
    }

    private fun isNeutral(codePoint: Int): Boolean {
        if (Character.isWhitespace(codePoint)) return true
        if (Character.isDigit(codePoint) && codePoint < 0x0980) return true
        return when (Character.getType(codePoint).toByte()) {
            Character.CONNECTOR_PUNCTUATION,
            Character.DASH_PUNCTUATION,
            Character.START_PUNCTUATION,
            Character.END_PUNCTUATION,
            Character.INITIAL_QUOTE_PUNCTUATION,
            Character.FINAL_QUOTE_PUNCTUATION,
            Character.OTHER_PUNCTUATION,
            Character.MATH_SYMBOL,
            Character.CURRENCY_SYMBOL,
            Character.MODIFIER_SYMBOL,
            Character.OTHER_SYMBOL,
            -> true
            else -> false
        }
    }
}
