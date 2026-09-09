package com.bookween.core.model

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * What the editor is allowed to produce.
 *
 * The draft endpoint validates nothing — it stores whatever it is handed —
 * and the reader gets `generateHTML(content, tiptapExtensions)`. So a node
 * type invented here saves with a 200 and then breaks the PUBLISHED ARTICLE
 * for every reader, long after the writer who typed it has gone. These tests
 * are the schema lock.
 */
class TiptapWriterTest {

    private val json = Json { ignoreUnknownKeys = true }

    private fun typesIn(node: JsonObject): Set<String> {
        val found = mutableSetOf<String>()
        fun walk(element: kotlinx.serialization.json.JsonElement) {
            when (element) {
                is JsonObject -> {
                    (element["type"] as? kotlinx.serialization.json.JsonPrimitive)
                        ?.takeIf { it.isString }?.let { found += it.content }
                    element.values.forEach(::walk)
                }
                is kotlinx.serialization.json.JsonArray -> element.forEach(::walk)
                else -> Unit
            }
        }
        walk(node)
        return found
    }

    /**
     * The schema, from `apps/web/src/lib/tiptap-content.ts`:
     * `[StarterKit.configure({ link: { openOnClick: false } }), Image]`.
     */
    private val allowed = setOf(
        "doc", "paragraph", "text", "heading", "bulletList", "orderedList", "listItem",
        "blockquote", "codeBlock", "horizontalRule", "image",
        "bold", "italic", "underline", "strike", "code", "link",
    )

    @Test
    fun `nothing this editor can build is outside the schema`() {
        // Every block kind and every mark, in one document.
        var id = 0L
        val blocks = BlockKind.entries.map { kind ->
            EditorBlock(
                id = id++,
                kind = kind,
                text = if (kind.isText) "some text here" else "",
                marks = if (kind.isText) {
                    Mark.entries.mapIndexed { index, mark ->
                        MarkRange(index, index + 1, mark, if (mark == Mark.LINK) "https://bookween.com" else null)
                    }
                } else {
                    emptyList()
                },
                src = if (kind == BlockKind.IMAGE) "https://bookween.com/i.png" else null,
                alt = if (kind == BlockKind.IMAGE) "A river" else null,
            )
        }

        val document = TiptapWriter.toJson(blocks)
        val produced = typesIn(document)

        assertTrue(
            produced.all { it in allowed },
            "produced node or mark types outside the schema: ${produced - allowed}",
        )
        assertEquals("doc", (document["type"] as kotlinx.serialization.json.JsonPrimitive).content)
    }

    @Test
    fun `an empty document is the one the server itself writes`() {
        assertEquals("""{"type":"doc","content":[]}""", TiptapWriter.empty().toString())
        assertEquals("""{"type":"doc","content":[]}""", TiptapWriter.toJson(emptyList()).toString())
    }

    @Test
    fun `a paragraph with a bold word serialises as three runs`() {
        val block = EditorBlock(0, BlockKind.PARAGRAPH, "hello world!", listOf(MarkRange(6, 11, Mark.BOLD)))

        val out = TiptapWriter.toJson(listOf(block)).toString()

        assertEquals(
            """{"type":"doc","content":[{"type":"paragraph","content":[""" +
                """{"type":"text","text":"hello "},""" +
                """{"type":"text","text":"world","marks":[{"type":"bold"}]},""" +
                """{"type":"text","text":"!"}]}]}""",
            out,
        )
    }

    /**
     * A list item wraps a PARAGRAPH. Text directly inside a listItem is not
     * the schema, and generateHTML would drop it.
     */
    @Test
    fun `consecutive items become one list of paragraphs`() {
        val blocks = listOf(
            EditorBlock(0, BlockKind.BULLET_ITEM, "one"),
            EditorBlock(1, BlockKind.BULLET_ITEM, "two"),
            EditorBlock(2, BlockKind.PARAGRAPH, "after"),
            EditorBlock(3, BlockKind.BULLET_ITEM, "three"),
        )

        val out = TiptapWriter.toJson(blocks).toString()

        assertTrue(out.contains("""{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"one"}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"two"}]}]}]}"""), out)
        // The paragraph ends the list; the item after it starts a new one.
        assertEquals(2, Regex("bulletList").findAll(out).count())
    }

    @Test
    fun `an ordered list is an orderedList`() {
        val out = TiptapWriter.toJson(
            listOf(EditorBlock(0, BlockKind.ORDERED_ITEM, "first")),
        ).toString()

        assertTrue(out.contains("\"orderedList\""), out)
        assertTrue(!out.contains("\"bulletList\""), out)
    }

    @Test
    fun `a quote wraps a paragraph, not text`() {
        val out = TiptapWriter.toJson(listOf(EditorBlock(0, BlockKind.QUOTE, "said so"))).toString()

        assertEquals(
            """{"type":"doc","content":[{"type":"blockquote","content":[{"type":"paragraph","content":[{"type":"text","text":"said so"}]}]}]}""",
            out,
        )
    }

    /** Marks inside code would be rendered as markup by anyone copying it out. */
    @Test
    fun `a code block carries literal text and no marks`() {
        val block = EditorBlock(0, BlockKind.CODE, "val x = 1", listOf(MarkRange(0, 3, Mark.BOLD)))

        val out = TiptapWriter.toJson(listOf(block)).toString()

        assertEquals(
            """{"type":"doc","content":[{"type":"codeBlock","content":[{"type":"text","text":"val x = 1"}]}]}""",
            out,
        )
    }

    /**
     * Only the target. Tiptap's Link renderHTML merges its own defaults for
     * target, rel and class, so sending them would be this client deciding
     * something the schema already decides.
     */
    @Test
    fun `a link carries its href and nothing else`() {
        val block = EditorBlock(
            0, BlockKind.PARAGRAPH, "read this",
            listOf(MarkRange(5, 9, Mark.LINK, "https://bookween.com")),
        )

        val out = TiptapWriter.toJson(listOf(block)).toString()

        assertTrue(out.contains("""{"type":"link","attrs":{"href":"https://bookween.com"}}"""), out)
        assertTrue(!out.contains("target"), out)
        assertTrue(!out.contains("rel"), out)
    }

    @Test
    fun `an image carries its source and its alt`() {
        val block = EditorBlock(0, BlockKind.IMAGE, src = "https://bookween.com/i.png", alt = "A river")

        val out = TiptapWriter.toJson(listOf(block)).toString()

        assertEquals(
            """{"type":"doc","content":[{"type":"image","attrs":{"src":"https://bookween.com/i.png","alt":"A river"}}]}""",
            out,
        )
    }

    @Test
    fun `an image with no alt sends null, the schema's own default`() {
        val out = TiptapWriter.toJson(
            listOf(EditorBlock(0, BlockKind.IMAGE, src = "https://x/i.png", alt = "")),
        ).toString()

        assertTrue(out.contains("""("alt":null)""".toRegex().pattern.let { "\"alt\":null" }), out)
    }

    @Test
    fun `an image with no source is dropped rather than written broken`() {
        assertEquals(
            """{"type":"doc","content":[]}""",
            TiptapWriter.toJson(listOf(EditorBlock(0, BlockKind.IMAGE))).toString(),
        )
    }

    @Test
    fun `heading levels are only the two a writer can reach`() {
        val out = TiptapWriter.toJson(
            listOf(
                EditorBlock(0, BlockKind.HEADING_2, "two"),
                EditorBlock(1, BlockKind.HEADING_3, "three"),
            ),
        ).toString()

        assertTrue(out.contains("""{"level":2}"""), out)
        assertTrue(out.contains("""{"level":3}"""), out)
        assertTrue(!out.contains("""{"level":1}"""), out)
    }

    // ---- and back again ----

    /**
     * A draft has to reopen as what was written. This is the round trip a
     * writer performs every time they close the app and come back.
     */
    @Test
    fun `a document survives being written, parsed and written again`() {
        val original = listOf(
            EditorBlock(0, BlockKind.HEADING_2, "একটি নদীর গল্প"),
            EditorBlock(1, BlockKind.PARAGRAPH, "নদীর কথা বলি।", listOf(MarkRange(0, 4, Mark.BOLD))),
            EditorBlock(2, BlockKind.BULLET_ITEM, "one"),
            EditorBlock(3, BlockKind.BULLET_ITEM, "two"),
            EditorBlock(4, BlockKind.QUOTE, "as they said"),
            EditorBlock(5, BlockKind.CODE, "val x = 1"),
            EditorBlock(6, BlockKind.RULE),
            EditorBlock(7, BlockKind.IMAGE, src = "https://bookween.com/i.png", alt = "A river"),
            EditorBlock(
                8, BlockKind.PARAGRAPH, "read this",
                listOf(MarkRange(5, 9, Mark.LINK, "https://bookween.com")),
            ),
        )

        val first = TiptapWriter.toJson(original).toString()
        val reopened = TiptapWriter.toBlocks(TiptapParser.parse(first))
        val second = TiptapWriter.toJson(reopened).toString()

        assertEquals(first, second, "reopening a draft changed it")
    }

    @Test
    fun `reopening restores the marks as ranges over the text`() {
        val original = listOf(
            EditorBlock(0, BlockKind.PARAGRAPH, "hello world!", listOf(MarkRange(6, 11, Mark.BOLD))),
        )

        val reopened = TiptapWriter.toBlocks(TiptapParser.parse(TiptapWriter.toJson(original).toString()))

        assertEquals("hello world!", reopened.single().text)
        assertEquals(listOf(MarkRange(6, 11, Mark.BOLD)), reopened.single().marks)
    }

    /**
     * A node type this build does not know must not vanish. The phone in
     * someone's hand is a version behind the server for as long as they take
     * to update it, and a draft that silently loses a paragraph on reopening
     * is worse than one that cannot be opened.
     */
    @Test
    fun `an unknown node comes back as a paragraph of its text, not as nothing`() {
        val stored = """{"type":"doc","content":[
            {"type":"paragraph","content":[{"type":"text","text":"before"}]},
            {"type":"somethingNew","content":[{"type":"text","text":"kept"}]},
            {"type":"paragraph","content":[{"type":"text","text":"after"}]}]}"""

        val blocks = TiptapWriter.toBlocks(TiptapParser.parse(stored))

        assertEquals(3, blocks.size)
        assertEquals(listOf("before", "kept", "after"), blocks.map { it.text })
        // And it goes back as a paragraph, which the schema does have.
        assertTrue(!TiptapWriter.toJson(blocks).toString().contains("somethingNew"))
    }
}
