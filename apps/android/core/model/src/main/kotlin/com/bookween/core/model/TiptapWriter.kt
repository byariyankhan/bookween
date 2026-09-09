package com.bookween.core.model

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject

/**
 * Blocks out, ProseMirror JSON in.
 *
 * SCHEMA-LOCKED, and that is the point of this file existing at all. The
 * draft endpoint stores whatever it is handed with no validation
 * (`values.content = patch.content ?? emptyTiptapDoc()`), while the reader
 * gets `generateHTML(content, tiptapExtensions)` — so a node type invented
 * here saves with a 200 and then breaks the PUBLISHED ARTICLE PAGE for every
 * reader, long after the writer who typed it has gone.
 *
 * The schema is exactly `[StarterKit.configure({ link: { openOnClick: false } }),
 * Image]` from `apps/web/src/lib/tiptap-content.ts`. Nothing here can emit
 * anything outside it, because the only way in is a [BlockKind] and a [Mark],
 * and both are closed sets.
 *
 * Heading levels are deliberately narrowed further than the schema allows.
 * StarterKit's Heading defaults to 1..6 and old articles containing an h1
 * still render, but neither of the site's toolbars can produce one — so this
 * offers 2 and 3, the levels a writer can actually reach today.
 */
object TiptapWriter {

    /** The empty document the server itself writes for a new draft. */
    fun empty(): JsonObject = buildJsonObject {
        put("type", "doc")
        putJsonArray("content") { }
    }

    fun toJson(blocks: List<EditorBlock>): JsonObject = buildJsonObject {
        put("type", "doc")
        put("content", group(blocks))
    }

    /**
     * List items have to be gathered.
     *
     * A reader edits a flat run of blocks — it is how typing works — but
     * ProseMirror wants `bulletList > listItem > paragraph`. Consecutive items
     * of the same kind become one list; a paragraph between them ends it,
     * which is exactly what pressing Enter twice does on the web.
     */
    private fun group(blocks: List<EditorBlock>): JsonArray = buildJsonArray {
        var index = 0
        while (index < blocks.size) {
            val block = blocks[index]
            val listKind = when (block.kind) {
                BlockKind.BULLET_ITEM -> "bulletList"
                BlockKind.ORDERED_ITEM -> "orderedList"
                else -> null
            }
            if (listKind == null) {
                node(block)?.let { add(it) }
                index += 1
                continue
            }
            val items = mutableListOf<EditorBlock>()
            while (index < blocks.size && blocks[index].kind == block.kind) {
                items += blocks[index]
                index += 1
            }
            add(
                buildJsonObject {
                    put("type", listKind)
                    putJsonArray("content") {
                        for (item in items) {
                            add(
                                buildJsonObject {
                                    put("type", "listItem")
                                    // A list item wraps a paragraph; text
                                    // directly inside one is not the schema.
                                    putJsonArray("content") {
                                        add(paragraph(item))
                                    }
                                },
                            )
                        }
                    }
                },
            )
        }
    }

    private fun node(block: EditorBlock): JsonObject? = when (block.kind) {
        BlockKind.PARAGRAPH -> paragraph(block)
        BlockKind.HEADING_2, BlockKind.HEADING_3 -> buildJsonObject {
            put("type", "heading")
            putJsonObject("attrs") { put("level", block.kind.headingLevel!!) }
            put("content", inlines(block))
        }
        BlockKind.QUOTE -> buildJsonObject {
            put("type", "blockquote")
            // A blockquote wraps blocks, not text.
            putJsonArray("content") { add(paragraph(block)) }
        }
        BlockKind.CODE -> buildJsonObject {
            put("type", "codeBlock")
            // Code is literal: marks inside it would be rendered as markup by
            // a reader who copied it out.
            putJsonArray("content") {
                if (block.text.isNotEmpty()) {
                    add(buildJsonObject { put("type", "text"); put("text", block.text) })
                }
            }
        }
        BlockKind.RULE -> buildJsonObject { put("type", "horizontalRule") }
        BlockKind.IMAGE -> block.src?.let { src ->
            buildJsonObject {
                put("type", "image")
                putJsonObject("attrs") {
                    put("src", src)
                    // Null rather than "" — the schema's own default, and what
                    // the alt prompt writes when a writer clears it.
                    if (block.alt.isNullOrBlank()) put("alt", null as String?) else put("alt", block.alt)
                }
            }
        }
        // A list item never reaches here: group() gathers them first.
        BlockKind.BULLET_ITEM, BlockKind.ORDERED_ITEM -> paragraph(block)
    }

    private fun paragraph(block: EditorBlock): JsonObject = buildJsonObject {
        put("type", "paragraph")
        put("content", inlines(block))
    }

    private fun inlines(block: EditorBlock): JsonArray = buildJsonArray {
        for (run in Marks.runs(block.text, block.marks)) {
            if (run.text.isEmpty()) continue
            add(
                buildJsonObject {
                    put("type", "text")
                    put("text", run.text)
                    if (run.marks.isNotEmpty()) {
                        putJsonArray("marks") {
                            for (mark in run.marks) {
                                add(
                                    buildJsonObject {
                                        put("type", mark.wire)
                                        // Only the target. Tiptap's Link
                                        // renderHTML merges its own defaults
                                        // for target/rel/class, so sending
                                        // them would be this client deciding
                                        // something the schema already decides.
                                        if (mark == Mark.LINK && run.link != null) {
                                            putJsonObject("attrs") { put("href", run.link) }
                                        }
                                    },
                                )
                            }
                        }
                    }
                },
            )
        }
    }

    /**
     * The other direction: a stored document back into editable blocks.
     *
     * Reuses [TiptapParser], so an editor can only reopen what the reader can
     * already draw — and a node type neither knows arrives as
     * [TiptapNode.Unknown] and becomes a paragraph of whatever text could be
     * recovered, rather than vanishing.
     */
    /**
     * The blocks, as the READER would parse them back.
     *
     * The preview's whole job: write the document the way the server will
     * store it, then read it the way the app reads a published article. Doing
     * it here rather than in the screen keeps `JsonObject` off the classpath
     * of every module that only wants to draw the result — and makes the
     * round trip itself testable without a device.
     */
    fun asDocument(blocks: List<EditorBlock>): TiptapDocument =
        TiptapParser.parse(toJson(blocks).toString())

    fun toBlocks(document: TiptapDocument): List<EditorBlock> {
        var id = 0L
        fun next() = id++
        return document.blocks.flatMap { node -> blocksOf(node, ::next) }
    }

    private fun blocksOf(node: TiptapNode, next: () -> Long): List<EditorBlock> = when (node) {
        is TiptapNode.Paragraph -> listOf(textBlock(next(), BlockKind.PARAGRAPH, node.content))
        is TiptapNode.Heading -> listOf(
            textBlock(next(), if (node.level >= 3) BlockKind.HEADING_3 else BlockKind.HEADING_2, node.content),
        )
        is TiptapNode.Blockquote -> node.content.flatMap { blocksOf(it, next) }
            .map { it.copy(kind = BlockKind.QUOTE) }
        is TiptapNode.CodeBlock -> listOf(EditorBlock(next(), BlockKind.CODE, node.code))
        is TiptapNode.BulletList -> node.items.map { item ->
            textBlock(next(), BlockKind.BULLET_ITEM, item.content.flatMap { inlinesOf(it) })
        }
        is TiptapNode.OrderedList -> node.items.map { item ->
            textBlock(next(), BlockKind.ORDERED_ITEM, item.content.flatMap { inlinesOf(it) })
        }
        TiptapNode.HorizontalRule -> listOf(EditorBlock(next(), BlockKind.RULE))
        is TiptapNode.Image -> listOf(EditorBlock(next(), BlockKind.IMAGE, src = node.src, alt = node.alt))
        is TiptapNode.Unknown -> listOf(EditorBlock(next(), BlockKind.PARAGRAPH, node.text))
    }

    private fun inlinesOf(node: TiptapNode): List<Inline> = when (node) {
        is TiptapNode.Paragraph -> node.content
        is TiptapNode.Heading -> node.content
        is TiptapNode.CodeBlock -> listOf(Inline(node.code))
        is TiptapNode.Unknown -> listOf(Inline(node.text))
        else -> emptyList()
    }

    /** Flattens runs back into text plus the ranges those runs described. */
    private fun textBlock(id: Long, kind: BlockKind, content: List<Inline>): EditorBlock {
        val text = StringBuilder()
        val marks = mutableListOf<MarkRange>()
        for (run in content) {
            val start = text.length
            text.append(run.text)
            for (mark in run.marks) {
                marks += MarkRange(start, text.length, mark, if (mark == Mark.LINK) run.link else null)
            }
        }
        // Adjacent identical marks came from separate runs and are one stretch
        // again once the text is one string.
        return EditorBlock(id, kind, text.toString(), merge(marks))
    }

    private fun merge(marks: List<MarkRange>): List<MarkRange> {
        val sorted = marks.sortedWith(compareBy({ it.mark.ordinal }, { it.href ?: "" }, { it.start }))
        val merged = mutableListOf<MarkRange>()
        for (mark in sorted) {
            val last = merged.lastOrNull()
            if (last != null && last.mark == mark.mark && last.href == mark.href && last.end >= mark.start) {
                merged[merged.size - 1] = last.copy(end = maxOf(last.end, mark.end))
            } else {
                merged += mark
            }
        }
        return merged.sortedWith(compareBy({ it.start }, { it.mark.ordinal }))
    }
}
