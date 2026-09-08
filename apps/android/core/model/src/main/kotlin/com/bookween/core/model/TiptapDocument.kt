package com.bookween.core.model

/**
 * An article body, as the server stores and sends it.
 *
 * The web keeps articles as Tiptap JSON and `GET /api/v1/articles/{slugOrId}`
 * returns that document unchanged, so this is a parser for the real stored
 * shape rather than for a native-only format invented alongside it. There is no
 * second representation to keep in step.
 *
 * The node and mark types are the ones Bookween's editor can produce — Tiptap's
 * StarterKit plus Image (see apps/web/src/lib/tiptap-content.ts). Production
 * articles today use only a subset of them (paragraph, heading, blockquote,
 * hardBreak, horizontalRule, image, bold, italic), but a writer can reach the
 * rest tomorrow and an article that renders as nothing is worse than one that
 * renders plainly.
 */
sealed interface TiptapNode {
    data class Paragraph(val content: List<Inline>) : TiptapNode

    /** `level` is 1..6 in the schema; anything outside is clamped rather than dropped. */
    data class Heading(val level: Int, val content: List<Inline>) : TiptapNode

    data class Blockquote(val content: List<TiptapNode>) : TiptapNode

    data class BulletList(val items: List<ListItem>) : TiptapNode

    data class OrderedList(val start: Int, val items: List<ListItem>) : TiptapNode

    data class ListItem(val content: List<TiptapNode>)

    data class CodeBlock(val language: String?, val code: String) : TiptapNode

    data class Image(
        val src: String,
        val alt: String?,
        val width: Int?,
        val height: Int?,
    ) : TiptapNode

    data object HorizontalRule : TiptapNode

    /**
     * A node type this build does not know.
     *
     * Kept rather than dropped, with whatever text could be recovered from it,
     * because the alternative is an app that silently omits a paragraph when
     * the web adds a node type — and the phone in someone's hand is a version
     * behind the server for as long as they take to update it.
     */
    data class Unknown(val type: String, val text: String) : TiptapNode
}

/** A run of text and the marks on it. Marks nest, so a run can carry several. */
data class Inline(
    val text: String,
    val marks: Set<Mark> = emptySet(),
    val link: String? = null,
)

enum class Mark {
    BOLD,
    ITALIC,
    UNDERLINE,
    STRIKE,
    CODE,
    LINK,
}

/** A whole article body. */
data class TiptapDocument(val blocks: List<TiptapNode>) {
    companion object {
        val EMPTY = TiptapDocument(emptyList())
    }
}
