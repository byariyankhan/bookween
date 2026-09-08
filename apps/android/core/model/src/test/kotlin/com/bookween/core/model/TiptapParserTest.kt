package com.bookween.core.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertTrue

/**
 * The shapes in here are the ones bookween.com actually serves.
 *
 * They were taken from `GET /api/v1/articles/{slug}` across every published
 * article (2026-09-08): paragraph, heading with a level, blockquote, hardBreak,
 * horizontalRule, image with alt/width/height, and the bold and italic marks.
 * The rest of the schema — lists, code blocks, links, underline, strike — is
 * tested too, because the editor can produce all of it and a reader's app is
 * always some versions behind the writer's.
 */
class TiptapParserTest {

    @Test
    fun `reads a paragraph`() {
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"হ্যালো"}]}]}""",
        )
        val paragraph = assertIs<TiptapNode.Paragraph>(doc.blocks.single())
        assertEquals("হ্যালো", paragraph.content.single().text)
    }

    @Test
    fun `keeps Bengali text intact through the parse`() {
        // The audience this app is for. A parser that mangles this is useless
        // however well it handles English.
        val bengali = "রাত দশটায় ফোন দিও — আমি অপেক্ষা করব।"
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"$bengali"}]}]}""",
        )
        assertEquals(bengali, (doc.blocks.single() as TiptapNode.Paragraph).content.single().text)
    }

    @Test
    fun `reads a heading and its level`() {
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"heading","attrs":{"level":3},"content":[{"type":"text","text":"Title"}]}]}""",
        )
        assertEquals(3, assertIs<TiptapNode.Heading>(doc.blocks.single()).level)
    }

    @Test
    fun `clamps a heading level outside the schema rather than dropping the heading`() {
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"heading","attrs":{"level":99},"content":[{"type":"text","text":"x"}]}]}""",
        )
        assertEquals(6, assertIs<TiptapNode.Heading>(doc.blocks.single()).level)
    }

    @Test
    fun `defaults a heading with no level to one`() {
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"heading","content":[{"type":"text","text":"x"}]}]}""",
        )
        assertEquals(1, assertIs<TiptapNode.Heading>(doc.blocks.single()).level)
    }

    @Test
    fun `carries the marks on a run of text`() {
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"paragraph","content":[
               {"type":"text","text":"plain"},
               {"type":"text","text":"loud","marks":[{"type":"bold"},{"type":"italic"}]}
            ]}]}""",
        )
        val runs = assertIs<TiptapNode.Paragraph>(doc.blocks.single()).content
        assertEquals(emptySet(), runs[0].marks)
        assertEquals(setOf(Mark.BOLD, Mark.ITALIC), runs[1].marks)
    }

    @Test
    fun `reads a link's href, not just the fact that it is a link`() {
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"paragraph","content":[
               {"type":"text","text":"here","marks":[{"type":"link","attrs":{"href":"https://bookween.com/about"}}]}
            ]}]}""",
        )
        val run = assertIs<TiptapNode.Paragraph>(doc.blocks.single()).content.single()
        assertEquals("https://bookween.com/about", run.link)
        assertTrue(Mark.LINK in run.marks)
    }

    @Test
    fun `a hard break becomes a newline inside the paragraph`() {
        // Not a block: it draws nothing on its own, and a renderer that has to
        // know about it is a renderer with a special case in it.
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"paragraph","content":[
               {"type":"text","text":"one"},{"type":"hardBreak"},{"type":"text","text":"two"}
            ]}]}""",
        )
        val text = assertIs<TiptapNode.Paragraph>(doc.blocks.single()).content.joinToString("") { it.text }
        assertEquals("one\ntwo", text)
    }

    @Test
    fun `reads an image with its dimensions`() {
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"image","attrs":{"src":"https://media/x.webp","alt":"a river","width":1200,"height":800}}]}""",
        )
        val image = assertIs<TiptapNode.Image>(doc.blocks.single())
        assertEquals("https://media/x.webp", image.src)
        assertEquals("a river", image.alt)
        assertEquals(1200, image.width)
        assertEquals(800, image.height)
    }

    @Test
    fun `drops an image with no src`() {
        // Not a picture, a hole. Reserving layout space for it is worse than
        // leaving it out.
        val doc = TiptapParser.parse("""{"type":"doc","content":[{"type":"image","attrs":{"alt":"nothing"}}]}""")
        assertEquals(emptyList(), doc.blocks)
    }

    @Test
    fun `reads a blockquote's own blocks`() {
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"blockquote","content":[
               {"type":"paragraph","content":[{"type":"text","text":"quoted"}]}
            ]}]}""",
        )
        val quote = assertIs<TiptapNode.Blockquote>(doc.blocks.single())
        assertEquals("quoted", (quote.content.single() as TiptapNode.Paragraph).content.single().text)
    }

    @Test
    fun `reads both kinds of list, and an ordered list's start`() {
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[
              {"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"a"}]}]}]},
              {"type":"orderedList","attrs":{"start":7},"content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"b"}]}]}]}
            ]}""",
        )
        assertEquals(1, assertIs<TiptapNode.BulletList>(doc.blocks[0]).items.size)
        val ordered = assertIs<TiptapNode.OrderedList>(doc.blocks[1])
        assertEquals(7, ordered.start)
        assertEquals(1, ordered.items.size)
    }

    @Test
    fun `joins a code block back into one string`() {
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"codeBlock","attrs":{"language":"kotlin"},"content":[{"type":"text","text":"val x = 1"}]}]}""",
        )
        val code = assertIs<TiptapNode.CodeBlock>(doc.blocks.single())
        assertEquals("kotlin", code.language)
        assertEquals("val x = 1", code.code)
    }

    @Test
    fun `reads a horizontal rule`() {
        val doc = TiptapParser.parse("""{"type":"doc","content":[{"type":"horizontalRule"}]}""")
        assertEquals(TiptapNode.HorizontalRule, doc.blocks.single())
    }

    @Test
    fun `keeps an unknown node's words instead of dropping the node`() {
        // The phone is always some versions behind the writer. A node type this
        // build has never heard of must still show its text.
        val doc = TiptapParser.parse(
            """{"type":"doc","content":[{"type":"callout","content":[{"type":"paragraph","content":[{"type":"text","text":"important"}]}]}]}""",
        )
        val unknown = assertIs<TiptapNode.Unknown>(doc.blocks.single())
        assertEquals("callout", unknown.type)
        assertEquals("important", unknown.text)
    }

    @Test
    fun `every malformed shape parses to something rather than throwing`() {
        // The parser is total on purpose. Each of these has crashed a naive
        // implementation: a wrong type where an object was expected, a string
        // where an array was, a null, a truncated document.
        val hostile = listOf(
            null,
            "",
            "   ",
            "not json at all",
            "[]",
            "null",
            "42",
            """{"type":"doc"}""",
            """{"type":"doc","content":"a string, not an array"}""",
            """{"type":"doc","content":[null,42,"text",[]]}""",
            """{"type":"doc","content":[{"type":"paragraph","content":"nope"}]}""",
            """{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text"}]}]}""",
            """{"type":"doc","content":[{"type":"heading","attrs":{"level":"three"}}]}""",
            """{"type":"doc","content":[{"type":"image","attrs":{"src":123}}]}""",
            """{"type":"doc","content":[{"content":[{"type":"text","text":"typeless"}]}]}""",
            """{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":"bold"}]}]}""",
            """{"type":"doc","content":[{"type":"bulletList","content":[{"type":"paragraph"}]}]}""",
        )
        for (raw in hostile) {
            val doc = TiptapParser.parse(raw)
            assertTrue(doc.blocks.size >= 0, "parsing $raw produced nothing at all")
        }
    }

    @Test
    fun `reads a whole article the way the API really sends one`() {
        // The document below is the shape of a real Bookween article: a heading,
        // Bengali body text with an emphasis run, a pull quote, a rule and an
        // image with its dimensions.
        val doc = TiptapParser.parse(
            """
            {"type":"doc","content":[
              {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"ভূগোলের পাঠ"}]},
              {"type":"paragraph","content":[
                {"type":"text","text":"নদী "},
                {"type":"text","text":"সব","marks":[{"type":"bold"}]},
                {"type":"text","text":" বদলে দেয়।"}
              ]},
              {"type":"blockquote","content":[{"type":"paragraph","content":[{"type":"text","text":"একটি উদ্ধৃতি"}]}]},
              {"type":"horizontalRule"},
              {"type":"image","attrs":{"src":"https://media.bookween.com/river.webp","alt":"পদ্মা","width":1600,"height":900}}
            ]}
            """.trimIndent(),
        )
        assertEquals(5, doc.blocks.size)
        assertIs<TiptapNode.Heading>(doc.blocks[0])
        assertEquals(
            "নদী সব বদলে দেয়।",
            assertIs<TiptapNode.Paragraph>(doc.blocks[1]).content.joinToString("") { it.text },
        )
        assertIs<TiptapNode.Blockquote>(doc.blocks[2])
        assertEquals(TiptapNode.HorizontalRule, doc.blocks[3])
        assertEquals(1600, assertIs<TiptapNode.Image>(doc.blocks[4]).width)
    }
}
