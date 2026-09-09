package com.bookween.core.model

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.intOrNull

/**
 * One notification.
 *
 * Every one of them is a thing that happened TO this reader, and the app is
 * the only place they are told: Bookween sends no email for any of this
 * (the founder's call — the email budget is small), so a notification not
 * drawn here is a decision the reader never learns about.
 */
data class NotificationDto(
    val id: String,
    /** follow, like, comment, friend_request, friend_accept, or a decision. */
    val type: String,
    val actorId: String,
    /**
     * The actor's profile CODE, carried in the payload's `username` slot.
     *
     * Empty for a decision notification, which presents as from Bookween
     * itself — the deciding staff member lives in a different table and has
     * no site account to open.
     */
    val actorCode: String,
    val actorName: String,
    val actorInitials: String,
    /** A literal hex the server chose, so every client draws one colour. */
    val actorColor: String,
    val actorImage: String?,
    val actorBadgeSlug: String?,
    val articleId: String?,
    val articleTitle: String?,
    val commentPreview: String?,
    /** ISO. [time] is the server's own compact English rendering of it. */
    val createdAt: String,
    val time: String,
    val isRead: Boolean,
    /** "today", "this-week" or "earlier". */
    val section: String,
    /**
     * Only on a friend_request, and recomputed by the server on every fetch.
     *
     * A notification is a historical record: the request it announced may have
     * been accepted, declined or superseded since. So the inline Confirm and
     * Cancel must key off THIS, never off the notification existing — a Cancel
     * on a stale row would delete a friendship that has since been accepted.
     */
    val friendRequestPending: Boolean,
    /** Real mutual friends, computed both sides. Never a stand-in number. */
    val mutualCount: Int,
) {
    /** Whether this came from Bookween rather than from a person. */
    val isFromBookween: Boolean get() = actorCode.isEmpty()
}

object NotificationParser {
    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    /** The three section headings, in the order the site prints them. */
    val SECTIONS: List<Pair<String, String>> = listOf(
        "today" to "Today",
        "this-week" to "This Week",
        "earlier" to "Earlier",
    )

    fun parse(raw: String?): List<NotificationDto>? {
        if (raw.isNullOrBlank()) return null
        val root = runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject ?: return null
        val list = root["notifications"] as? JsonArray ?: return null
        return list.mapNotNull { one(it as? JsonObject) }
    }

    private fun one(node: JsonObject?): NotificationDto? {
        if (node == null) return null
        val id = node.string("id") ?: return null
        val type = node.string("type") ?: return null
        val from = node["fromUser"] as? JsonObject
        val article = node["targetArticle"] as? JsonObject
        return NotificationDto(
            id = id,
            type = type,
            actorId = from?.string("id").orEmpty(),
            actorCode = from?.string("username").orEmpty(),
            actorName = from?.string("name").orEmpty(),
            actorInitials = from?.string("initials").orEmpty(),
            actorColor = from?.string("avatarColor").orEmpty(),
            actorImage = from?.string("image"),
            actorBadgeSlug = from?.string("badgeSlug"),
            articleId = article?.string("id"),
            articleTitle = article?.string("title"),
            commentPreview = node.string("commentPreview"),
            createdAt = node.string("createdAt").orEmpty(),
            time = node.string("time").orEmpty(),
            isRead = node.bool("isRead") ?: false,
            section = node.string("section") ?: "earlier",
            friendRequestPending = node.bool("friendRequestPending") ?: false,
            mutualCount = node.int("mutualCount") ?: 0,
        )
    }

    /**
     * The sentence a row prints.
     *
     * Written here rather than on the screen so the wording has one home and
     * can be tested without a device. A type this build does not know still
     * gets a row — a notification nobody drew is a decision the reader never
     * heard about.
     */
    fun sentence(notification: NotificationDto): String = when (notification.type) {
        "follow" -> "started following you"
        "like" -> "liked your article"
        "comment" -> "commented on your article"
        "friend_request" -> "sent you a friend request"
        "friend_accept" -> "accepted your friend request"
        "verification_approved" -> "Your writer verification was approved."
        "verification_rejected" -> "Your writer verification was not approved."
        "monetization_approved" -> "Your monetization application was approved."
        "monetization_rejected" -> "Your monetization application was not approved."
        "report_resolved" -> "A report you made was acted on."
        "report_dismissed" -> "A report you made was reviewed and dismissed."
        "content_removed" -> "Something you posted was removed."
        else -> "did something on Bookween"
    }

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun JsonObject.int(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull

    private fun JsonObject.bool(key: String): Boolean? = (this[key] as? JsonPrimitive)?.booleanOrNull
}
