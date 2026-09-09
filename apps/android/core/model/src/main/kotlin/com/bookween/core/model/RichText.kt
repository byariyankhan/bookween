package com.bookween.core.model

/**
 * An inline mark, and the stretch of a block it covers.
 *
 * Marks are kept as RANGES over plain text rather than as a tree of runs,
 * because that is what an editor edits: a reader types into a string and the
 * marks have to move with it. Runs are what the wire format wants, and
 * [TiptapWriter] builds them at the end.
 */
data class MarkRange(val start: Int, val end: Int, val mark: Mark, val href: String? = null) {
    init {
        require(start <= end) { "a mark cannot end before it starts" }
    }

    val isEmpty: Boolean get() = start == end
}

/**
 * The wire name of each mark.
 *
 * The reader's own [Mark] enum, reused rather than duplicated: an editor that
 * knew a different set of marks from the renderer beside it would eventually
 * produce something the app itself could not draw.
 */
internal val Mark.wire: String get() = when (this) {
    Mark.BOLD -> "bold"
    Mark.ITALIC -> "italic"
    Mark.UNDERLINE -> "underline"
    Mark.STRIKE -> "strike"
    Mark.CODE -> "code"
    Mark.LINK -> "link"
}

/** The block types the schema has. Nothing else may be produced. */
enum class BlockKind(val wire: String) {
    PARAGRAPH("paragraph"),
    HEADING_2("heading"),
    HEADING_3("heading"),
    BULLET_ITEM("listItem"),
    ORDERED_ITEM("listItem"),
    QUOTE("blockquote"),
    CODE("codeBlock"),
    RULE("horizontalRule"),
    IMAGE("image");

    /** Whether a reader types into it. A rule and an image have no text. */
    val isText: Boolean get() = this != RULE && this != IMAGE

    val headingLevel: Int? get() = when (this) {
        HEADING_2 -> 2
        HEADING_3 -> 3
        else -> null
    }
}

/**
 * One block of a document being edited.
 *
 * [text] is plain; [marks] say which stretches of it are bold, a link, and so
 * on. An image block carries no text — its [src] and [alt] are the content.
 */
data class EditorBlock(
    val id: Long,
    val kind: BlockKind,
    val text: String = "",
    val marks: List<MarkRange> = emptyList(),
    val src: String? = null,
    val alt: String? = null,
)

/**
 * Keeping marks attached to the words they were put on.
 *
 * This is the whole risk of a rich-text editor and it is arithmetic, so it
 * lives here where it can be tested exhaustively rather than in a composable
 * where it can only be tried.
 *
 * The rule at every edit: text inserted or removed BEFORE a mark shifts it;
 * text removed THROUGH a mark shortens it; a mark whose whole range is removed
 * disappears rather than collapsing to a zero-width span that would later
 * swallow whatever was typed in its place.
 */
object Marks {

    /**
     * Moves every mark to follow an edit.
     *
     * The edit is described the way a text field reports one: everything
     * between [from] and [until] in the OLD text was replaced by [inserted]
     * characters.
     */
    fun afterEdit(marks: List<MarkRange>, from: Int, until: Int, inserted: Int): List<MarkRange> {
        val removed = until - from
        val delta = inserted - removed
        return marks.mapNotNull { mark ->
            val start = moveStart(mark.start, from, until, delta)
            val end = moveEnd(mark.end, from, until, delta)
            // A mark whose text is entirely gone goes with it. Kept as a
            // zero-width range it would silently re-apply itself to whatever
            // the reader typed next, which looks like the editor deciding
            // things on its own.
            if (start >= end) null else mark.copy(start = start, end = end)
        }
    }

    /**
     * A mark's two ends move differently, and the difference is the whole
     * behaviour of typing at its edge.
     *
     * Text typed immediately BEFORE a bold word is not bold, so the start
     * moves out of its way. Text typed immediately AFTER one is not bold
     * either, so the end stays where it is. Treating both ends the same makes
     * one edge of every mark sticky — type before a bold word and the new
     * text turns bold on its own.
     */
    private fun moveStart(point: Int, from: Int, until: Int, delta: Int): Int = when {
        point < from -> point
        point >= until -> point + delta
        // Inside the replaced stretch: collapse to where it began.
        else -> from
    }

    private fun moveEnd(point: Int, from: Int, until: Int, delta: Int): Int = when {
        point <= from -> point
        point >= until -> point + delta
        else -> from
    }

    /**
     * Adds a mark over a stretch, merging with what is already there.
     *
     * Two bold ranges that touch become one, because the alternative is a
     * document that grows a new span every time a reader extends a word — and
     * the wire format would then carry dozens of identical adjacent runs.
     */
    fun toggle(
        marks: List<MarkRange>,
        start: Int,
        end: Int,
        mark: Mark,
        href: String? = null,
    ): List<MarkRange> {
        if (start >= end) return marks
        val others = marks.filter { it.mark != mark }
        val same = marks.filter { it.mark == mark }
        // Applied to something already entirely covered by the SAME mark?
        // Then this is a removal — the gesture that turned it on turns it off.
        //
        // `href` is part of "the same": a second link over the first is a
        // reader retargeting it, not un-linking it, and reading that as a
        // removal would delete the link they were trying to change.
        val covered = same.any { it.start <= start && it.end >= end && it.href == href }
        val changed = if (covered) remove(same, start, end) else add(same, start, end, mark, href)
        return (others + changed).sortedWith(compareBy({ it.start }, { it.mark.ordinal }))
    }

    /** Whether every character of a stretch already carries a mark. */
    fun covers(marks: List<MarkRange>, start: Int, end: Int, mark: Mark): Boolean {
        if (start >= end) return false
        return marks.any { it.mark == mark && it.start <= start && it.end >= end }
    }

    private fun add(
        same: List<MarkRange>,
        start: Int,
        end: Int,
        mark: Mark,
        href: String?,
    ): List<MarkRange> {
        var low = start
        var high = end
        val untouched = mutableListOf<MarkRange>()
        for (existing in same) {
            // Touching counts as overlapping: "bold" then "bold" adjacent is
            // one bold stretch, not two.
            if (existing.end < low || existing.start > high) {
                untouched += existing
            } else if (existing.href == href) {
                low = minOf(low, existing.start)
                high = maxOf(high, existing.end)
            } else {
                // A link with a different target is a different mark, so it is
                // replaced over the overlap rather than merged into one.
                untouched += trimAround(existing, start, end)
            }
        }
        return untouched.filterNot { it.isEmpty } + MarkRange(low, high, mark, href)
    }

    private fun remove(same: List<MarkRange>, start: Int, end: Int): List<MarkRange> =
        same.flatMap { trimAround(it, start, end) }.filterNot { it.isEmpty }

    /** Whatever of [existing] lies outside [start, end) — nothing, one piece, or two. */
    private fun trimAround(existing: MarkRange, start: Int, end: Int): List<MarkRange> {
        if (existing.end <= start || existing.start >= end) return listOf(existing)
        val pieces = mutableListOf<MarkRange>()
        if (existing.start < start) pieces += existing.copy(end = start)
        if (existing.end > end) pieces += existing.copy(start = end)
        return pieces
    }

    /**
     * The marks as RUNS: the wire format's shape.
     *
     * Every position of the text gets the set of marks covering it, and
     * adjacent positions with the same set become one run — which is exactly
     * what ProseMirror stores, and what makes two documents that look the same
     * serialise the same.
     */
    fun runs(text: String, marks: List<MarkRange>): List<Inline> {
        if (text.isEmpty()) return emptyList()
        val runs = mutableListOf<Inline>()
        var runStart = 0
        var current = marksAt(marks, 0)
        for (index in 1..text.length) {
            val here = if (index == text.length) null else marksAt(marks, index)
            if (here != current) {
                runs += inline(text.substring(runStart, index), current)
                runStart = index
                current = here ?: emptyList()
            }
        }
        if (runStart < text.length) runs += inline(text.substring(runStart), current)
        return runs
    }

    private fun marksAt(marks: List<MarkRange>, index: Int): List<MarkRange> =
        marks.filter { index >= it.start && index < it.end }
            .sortedWith(compareBy({ it.mark.ordinal }, { it.href ?: "" }))

    private fun inline(text: String, covering: List<MarkRange>) = Inline(
        text = text,
        marks = covering.map { it.mark }.toSet(),
        // ProseMirror carries the target on the link mark; the reader's shape
        // carries it beside the run, which is the same fact in a place a
        // renderer can reach without unpacking a set.
        link = covering.firstOrNull { it.mark == Mark.LINK }?.href,
    )
}

/** One replacement, as a text field reports it: [from, until) became [inserted] characters. */
data class TextEdit(val from: Int, val until: Int, val inserted: Int) {
    val isEmpty: Boolean get() = from == until && inserted == 0
}

/**
 * What changed between two versions of a block's text.
 *
 * Compose hands an editor the whole new string, not the edit that produced it,
 * and [Marks.afterEdit] needs the edit. Recovering it is the common prefix and
 * the common suffix: everything between them is what was replaced.
 *
 * That recovery is not always the edit the reader actually made — replacing
 * "cat" with "cart" could be an inserted "r" or a rewritten word — but it is
 * always the SMALLEST edit consistent with both strings, which is the one that
 * disturbs the fewest marks. Guessing bigger would move marks that did not
 * need to move.
 */
object TextDiff {

    fun between(old: String, new: String): TextEdit {
        if (old == new) return TextEdit(old.length, old.length, 0)

        var prefix = 0
        val shortest = minOf(old.length, new.length)
        while (prefix < shortest && old[prefix] == new[prefix]) prefix++

        // The suffix is measured from the end and may not run back past the
        // prefix — otherwise "aa" -> "aaa" reports a negative-length removal.
        var suffix = 0
        while (
            suffix < shortest - prefix &&
            old[old.length - 1 - suffix] == new[new.length - 1 - suffix]
        ) suffix++

        return TextEdit(
            from = prefix,
            until = old.length - suffix,
            inserted = new.length - suffix - prefix,
        )
    }
}
