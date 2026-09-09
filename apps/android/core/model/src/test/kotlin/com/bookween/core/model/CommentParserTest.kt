package com.bookween.core.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** A thread off the wire, including the shapes that are missing pieces. */
class CommentParserTest {

    private val page = """
        {
          "comments": [
            {
              "id": "c1",
              "articleId": "a1",
              "parentId": null,
              "body": "লেখাটা দারুণ লাগল",
              "likeCount": 3,
              "isLiked": true,
              "createdAt": "2026-09-09T10:00:00.000Z",
              "timestamp": "2h ago",
              "isOwn": false,
              "user": {
                "id": "u2",
                "name": "আরিয়ান খান",
                "initials": "আখ",
                "color": "avatar-3",
                "image": null,
                "profileHref": "/id/ariyan70",
                "badgeSlug": "author"
              },
              "replies": [
                {
                  "id": "c2",
                  "articleId": "a1",
                  "parentId": "c1",
                  "body": "ধন্যবাদ",
                  "likeCount": 0,
                  "isLiked": false,
                  "createdAt": "2026-09-09T10:05:00.000Z",
                  "timestamp": "1h ago",
                  "isOwn": true,
                  "user": { "id": "u1", "name": "Me", "initials": "M", "color": "avatar-1" },
                  "replies": []
                }
              ]
            }
          ],
          "totalCount": 2,
          "threadCount": 1
        }
    """.trimIndent()

    @Test
    fun `a thread arrives whole, replies and all`() {
        val parsed = CommentParser.page(page)!!
        assertEquals(1, parsed.comments.size)
        assertEquals(2, parsed.totalCount)
        assertEquals(1, parsed.threadCount)

        val top = parsed.comments.single()
        assertEquals("লেখাটা দারুণ লাগল", top.body)
        assertEquals(3, top.likeCount)
        assertTrue(top.isLiked)
        assertFalse(top.isOwn)
        assertEquals("আরিয়ান খান", top.user.name)
        assertEquals("/id/ariyan70", top.user.profileHref)
        assertEquals("author", top.user.badgeSlug)

        val reply = top.replies.single()
        assertEquals("c1", reply.parentId)
        assertTrue(reply.isOwn)
        // Absent fields are absent, not invented.
        assertNull(reply.user.profileHref)
        assertNull(reply.user.badgeSlug)
    }

    @Test
    fun `the article payload's key is items, and it parses the same`() {
        // The comments endpoint says `comments`; the article payload says
        // `items`. Same shape, two names, and neither is worth a second parser.
        val inside = page.replace("\"comments\":", "\"items\":")
        val parsed = CommentParser.page(inside)!!
        assertEquals(1, parsed.comments.size)
        assertEquals(2, parsed.totalCount)
    }

    @Test
    fun `a comment with no user is still a comment`() {
        val parsed = CommentParser.page(
            """{"comments":[{"id":"c9","body":"hi"}],"totalCount":1,"threadCount":1}""",
        )!!
        val comment = parsed.comments.single()
        assertEquals("hi", comment.body)
        assertEquals("", comment.user.name)
        assertEquals(0, comment.likeCount)
        assertFalse(comment.isLiked)
        assertEquals(emptyList<CommentDto>(), comment.replies)
    }

    @Test
    fun `a comment with no id is dropped rather than drawn as a blank row`() {
        val parsed = CommentParser.page(
            """{"comments":[{"body":"orphan"},{"id":"c1","body":"real"}],"totalCount":2,"threadCount":2}""",
        )!!
        assertEquals(listOf("real"), parsed.comments.map { it.body })
    }

    @Test
    fun `rubbish is null, never a crash mid-article`() {
        assertNull(CommentParser.page(null))
        assertNull(CommentParser.page(""))
        assertNull(CommentParser.page("not json"))
        assertNull(CommentParser.page("""{"totalCount":3}"""))
    }

    @Test
    fun `the page sizes are the server's own`() {
        assertEquals(3, CommentParser.FIRST_PAGE)
        assertEquals(10, CommentParser.PAGE_SIZE)
    }

    @Test
    fun `an article payload carries its own first page`() {
        val article = """
            {
              "title": "A river",
              "author": { "id": "u2", "name": "Ariyan", "code": "ariyan70" },
              "shareUrl": "https://bookween.com/article/a-river",
              "viewer": { "isBookmarked": true, "reaction": "like", "isFollowingAuthor": true, "isAuthor": false },
              "comments": { "items": [], "totalCount": 7, "threadCount": 4 }
            }
        """.trimIndent()
        val parsed = ArticleParser.parse(article)!!
        assertEquals("u2", parsed.authorId)
        assertEquals("ariyan70", parsed.authorCode)
        assertEquals("https://bookween.com/article/a-river", parsed.shareUrl)
        assertTrue(parsed.isBookmarked)
        assertEquals("like", parsed.reaction)
        assertTrue(parsed.isFollowingAuthor)
        assertFalse(parsed.isAuthor)
        assertEquals(7, parsed.commentCount)
        assertEquals(7, parsed.comments?.totalCount)
    }

    @Test
    fun `an article with no viewer block is a signed-out read, not a broken one`() {
        val parsed = ArticleParser.parse("""{"title":"A river"}""")!!
        assertFalse(parsed.isBookmarked)
        assertNull(parsed.reaction)
        assertFalse(parsed.isFollowingAuthor)
        assertEquals(0, parsed.commentCount)
        assertNull(parsed.comments)
    }
}
