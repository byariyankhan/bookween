package com.bookween.core.model

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/**
 * Turns the stored Tiptap JSON into [TiptapDocument].
 *
 * Written to be total. Every path that could throw returns something instead:
 * a malformed document is an empty one, an unreadable block is
 * [TiptapNode.Unknown] carrying whatever text was recoverable, and a missing
 * attribute takes a default. An article that renders imperfectly is a bad
 * afternoon; an article that crashes the reader is a one-star review.
 */
object TiptapParser {
    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    fun parse(raw: String?): TiptapDocument {
        if (raw.isNullOrBlank()) return TiptapDocument.EMPTY
        val element = runCatching { json.parseToJsonElement(raw) }.getOrNull() ?: return TiptapDocument.EMPTY
        return parse(element)
    }

    fun parse(element: JsonElement?): TiptapDocument {
        val doc = element as? JsonObject ?: return TiptapDocument.EMPTY
        // The root is `{"type":"doc","content":[...]}`. Anything else — a bare
        // array, a node sent without its wrapper — is read for its content all
        // the same rather than refused.
        val content = doc.array("content") ?: return TiptapDocument.EMPTY
        return TiptapDocument(content.mapNotNull { block(it) })
    }

    private fun block(element: JsonElement): TiptapNode? {
        val node = element as? JsonObject ?: return null
        val children = node.array("content") ?: JsonArray(emptyList())
        return when (node.string("type")) {
            "paragraph" -> TiptapNode.Paragraph(inlines(children))
            "heading" -> TiptapNode.Heading(
                // Clamped, not dropped: a level outside 1..6 is still a heading
                // and still the shape of the section.
                level = (node.attrs()?.int("level") ?: 1).coerceIn(1, 6),
                content = inlines(children),
            )
            "blockquote" -> TiptapNode.Blockquote(children.mapNotNull { block(it) })
            "bulletList" -> TiptapNode.BulletList(children.mapNotNull { listItem(it) })
            "orderedList" -> TiptapNode.OrderedList(
                start = node.attrs()?.int("start") ?: 1,
                items = children.mapNotNull { listItem(it) },
            )
            "codeBlock" -> TiptapNode.CodeBlock(
                language = node.attrs()?.string("language"),
                // A code block's text is never marked up, so the runs are
                // joined back into one string rather than kept as inlines.
                code = inlines(children).joinToString("") { it.text },
            )
            "horizontalRule" -> TiptapNode.HorizontalRule
            "image" -> node.attrs()?.string("src")?.let { src ->
                TiptapNode.Image(
                    src = src,
                    alt = node.attrs()?.string("alt"),
                    width = node.attrs()?.int("width"),
                    height = node.attrs()?.int("height"),
                )
            }
            // An image without a src is not a picture, it is a hole. Drop it.
            null -> null
            else -> TiptapNode.Unknown(node.string("type").orEmpty(), plainText(node))
        }
    }

    private fun listItem(element: JsonElement): TiptapNode.ListItem? {
        val node = element as? JsonObject ?: return null
        if (node.string("type") != "listItem") return null
        val children = node.array("content") ?: JsonArray(emptyList())
        return TiptapNode.ListItem(children.mapNotNull { block(it) })
    }

    private fun inlines(content: JsonArray): List<Inline> =
        content.mapNotNull { element ->
            val node = element as? JsonObject ?: return@mapNotNull null
            when (node.string("type")) {
                "text" -> node.string("text")?.let { text ->
                    val marks = node.array("marks") ?: JsonArray(emptyList())
                    Inline(
                        text = text,
                        marks = marks.mapNotNullTo(mutableSetOf()) { mark(it) },
                        link = marks.firstLinkHref(),
                    )
                }
                // A hard break is a newline inside a paragraph, not a block of
                // its own — flattening it here keeps the renderer from having
                // to know about a node that draws nothing.
                "hardBreak" -> Inline("\n")
                else -> null
            }
        }

    private fun mark(element: JsonElement): Mark? =
        when ((element as? JsonObject)?.string("type")) {
            "bold", "strong" -> Mark.BOLD
            "italic", "em" -> Mark.ITALIC
            "underline" -> Mark.UNDERLINE
            "strike" -> Mark.STRIKE
            "code" -> Mark.CODE
            "link" -> Mark.LINK
            else -> null
        }

    private fun JsonArray.firstLinkHref(): String? =
        asSequence()
            .mapNotNull { it as? JsonObject }
            .firstOrNull { it.string("type") == "link" }
            ?.attrs()
            ?.string("href")

    /**
     * Every bit of text under a node, in order.
     *
     * Used for [TiptapNode.Unknown], so that a node type this build has never
     * heard of still shows its words rather than vanishing.
     */
    private fun plainText(node: JsonElement): String = when (node) {
        is JsonObject -> when {
            node.string("type") == "text" -> node.string("text").orEmpty()
            else -> node.array("content").orEmpty().joinToString(" ") { plainText(it) }.trim()
        }
        is JsonArray -> node.joinToString(" ") { plainText(it) }.trim()
        else -> ""
    }

    // Accessors that answer null rather than throwing. `jsonPrimitive` and
    // `jsonObject` both throw on the wrong shape, which is exactly what a
    // parser fed a malformed document must not do.
    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun JsonObject.int(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull

    private fun JsonObject.array(key: String): JsonArray? = this[key] as? JsonArray

    private fun JsonObject.attrs(): JsonObject? = this["attrs"] as? JsonObject

    private fun JsonArray?.orEmpty(): JsonArray = this ?: JsonArray(emptyList())
}
