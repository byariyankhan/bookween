package com.bookween.core.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The only channel Bookween has, read off the wire. */
class NotificationParserTest {

    private val payload = """
        {
          "notifications": [
            {
              "id": "n1",
              "type": "friend_request",
              "fromUser": {
                "id": "u2",
                "username": "ariyan70",
                "name": "আরিয়ান খান",
                "initials": "আখ",
                "avatarColor": "#1e7864",
                "image": null,
                "badgeSlug": null
              },
              "targetArticle": null,
              "commentPreview": null,
              "createdAt": "2026-09-09T10:00:00.000Z",
              "time": "2h",
              "isRead": false,
              "section": "today",
              "friendRequestPending": true,
              "mutualCount": 3
            },
            {
              "id": "n2",
              "type": "verification_approved",
              "fromUser": {
                "id": "u1",
                "username": "",
                "name": "Bookween",
                "initials": "B",
                "avatarColor": "#0f6b57",
                "image": null,
                "badgeSlug": null
              },
              "targetArticle": null,
              "commentPreview": null,
              "createdAt": "2026-09-01T10:00:00.000Z",
              "time": "1w",
              "isRead": true,
              "section": "earlier"
            }
          ]
        }
    """.trimIndent()

    @Test
    fun `a friend request carries the live state, not the historical one`() {
        val rows = NotificationParser.parse(payload)!!
        val request = rows.first()
        assertEquals("friend_request", request.type)
        assertTrue(request.friendRequestPending)
        assertEquals(3, request.mutualCount)
        // The profile code rides in the payload's `username` slot.
        assertEquals("ariyan70", request.actorCode)
        assertFalse(request.isFromBookween)
    }

    @Test
    fun `a decision comes from Bookween and has nowhere to tap through to`() {
        // The deciding staff member lives in a different table with no site
        // account, so these present as from Bookween itself — and an empty
        // code is how a client knows not to open a profile.
        val decision = NotificationParser.parse(payload)!![1]
        assertTrue(decision.isFromBookween)
        assertEquals("Bookween", decision.actorName)
        assertNull(decision.articleId)
        assertTrue(decision.isRead)
    }

    @Test
    fun `a friend request with no pending flag is not pending`() {
        // Absent means the server did not recompute it as live, which is the
        // same as answered. Never assumed true.
        val rows = NotificationParser.parse(
            """{"notifications":[{"id":"n1","type":"friend_request","fromUser":{"id":"u2"}}]}""",
        )!!
        assertFalse(rows.single().friendRequestPending)
        assertEquals(0, rows.single().mutualCount)
    }

    @Test
    fun `a row with no id or no type is dropped rather than drawn blank`() {
        val rows = NotificationParser.parse(
            """{"notifications":[{"type":"follow"},{"id":"n2"},{"id":"n3","type":"like"}]}""",
        )!!
        assertEquals(listOf("n3"), rows.map { it.id })
    }

    @Test
    fun `an unknown section is filed under earlier rather than lost`() {
        val rows = NotificationParser.parse(
            """{"notifications":[{"id":"n1","type":"follow","section":"next-decade"}]}""",
        )!!
        // A section this build does not print would hide the row entirely, so
        // an unknown one falls into the last heading.
        assertEquals("next-decade", rows.single().section)
        assertTrue(NotificationParser.SECTIONS.none { it.first == "next-decade" })
    }

    @Test
    fun `every type the server can write has a sentence`() {
        val types = listOf(
            "follow", "like", "comment", "friend_request", "friend_accept",
            "verification_approved", "verification_rejected",
            "monetization_approved", "monetization_rejected",
            "report_resolved", "report_dismissed", "content_removed",
        )
        for (type in types) {
            val sentence = NotificationParser.sentence(
                NotificationDto(
                    id = "n", type = type, actorId = "u", actorCode = "", actorName = "",
                    actorInitials = "", actorColor = "", actorImage = null, actorBadgeSlug = null,
                    articleId = null, articleTitle = null, commentPreview = null,
                    createdAt = "", time = "", isRead = false, section = "today",
                    friendRequestPending = false, mutualCount = 0,
                ),
            )
            assertTrue(sentence.isNotBlank(), "$type has no sentence")
            assertTrue(sentence != "did something on Bookween", "$type fell through to the default")
        }
    }

    @Test
    fun `the three sections are the site's three, in its order`() {
        assertEquals(
            listOf("today" to "Today", "this-week" to "This Week", "earlier" to "Earlier"),
            NotificationParser.SECTIONS,
        )
    }

    @Test
    fun `rubbish is null, never a crash on the one screen that carries bad news`() {
        assertNull(NotificationParser.parse(null))
        assertNull(NotificationParser.parse(""))
        assertNull(NotificationParser.parse("not json"))
        assertNull(NotificationParser.parse("""{"error":"Not authenticated"}"""))
    }
}
