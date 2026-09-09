package com.bookween.core.model

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.intOrNull

/** Who wrote a comment. */
data class CommentUserDto(
    val id: String,
    val name: String,
    val initials: String,
    /** The avatar palette slot the server chose — `avatar-1` … `avatar-12`. */
    val color: String,
    val image: String?,
    /** `/id/{code}`, or null for a commenter with no profile row. */
    val profileHref: String?,
    val badgeSlug: String?,
)

/**
 * One comment, and the replies under it.
 *
 * A thread is read WHOLE: the server pages top-level comments and sends every
 * reply with each one, because paging inside a thread cuts a conversation in
 * half. So [replies] is complete and needs no second request.
 */
data class CommentDto(
    val id: String,
    val articleId: String,
    val parentId: String?,
    val body: String,
    val likeCount: Int,
    val isLiked: Boolean,
    /** ISO. [timestamp] is the server's own English rendering of it. */
    val createdAt: String,
    val timestamp: String,
    val isOwn: Boolean,
    val user: CommentUserDto,
    val replies: List<CommentDto>,
)

/**
 * One page of a thread.
 *
 * [totalCount] counts every comment on the post, replies included — the number
 * the engagement bar prints. [threadCount] counts only top-level ones, which is
 * how a client knows whether another page exists without asking for it.
 */
data class CommentPageDto(
    val comments: List<CommentDto>,
    val totalCount: Int,
    val threadCount: Int,
)

/** How a thread is ordered. Replies inside one are always oldest-first. */
enum class CommentSort(val wire: String) { RECENT("recent"), LIKED("liked"), OLDEST("oldest") }

object CommentParser {
    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    /** The server's own first page: three threads, then ten per "Load more". */
    const val FIRST_PAGE = 3
    const val PAGE_SIZE = 10

    fun page(raw: String?): CommentPageDto? {
        if (raw.isNullOrBlank()) return null
        val root = runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject ?: return null
        return pageOf(root)
    }

    /** The same thing from a node already parsed — the article payload's own. */
    fun pageOf(root: JsonObject?): CommentPageDto? {
        if (root == null) return null
        // `comments` on the comments endpoint, `items` inside the article
        // payload. Same shape, two names, and neither is worth a second parser.
        val list = (root["comments"] ?: root["items"]) as? JsonArray ?: return null
        return CommentPageDto(
            comments = list.mapNotNull { comment(it as? JsonObject) },
            totalCount = root.int("totalCount") ?: 0,
            threadCount = root.int("threadCount") ?: 0,
        )
    }

    fun comment(node: JsonObject?): CommentDto? {
        if (node == null) return null
        val id = node.string("id") ?: return null
        val user = node["user"] as? JsonObject
        return CommentDto(
            id = id,
            articleId = node.string("articleId").orEmpty(),
            parentId = node.string("parentId"),
            body = node.string("body").orEmpty(),
            likeCount = node.int("likeCount") ?: 0,
            isLiked = node.bool("isLiked") ?: false,
            createdAt = node.string("createdAt").orEmpty(),
            timestamp = node.string("timestamp").orEmpty(),
            // Absent for a signed-out reader, which is not the same as false
            // being sent — but it means the same thing here: not yours.
            isOwn = node.bool("isOwn") ?: false,
            user = CommentUserDto(
                id = user?.string("id").orEmpty(),
                name = user?.string("name").orEmpty(),
                initials = user?.string("initials").orEmpty(),
                color = user?.string("color").orEmpty(),
                image = user?.string("image"),
                profileHref = user?.string("profileHref"),
                badgeSlug = user?.string("badgeSlug"),
            ),
            replies = (node["replies"] as? JsonArray).orEmpty()
                .mapNotNull { comment(it as? JsonObject) },
        )
    }

    private fun JsonArray?.orEmpty(): JsonArray = this ?: JsonArray(emptyList())

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun JsonObject.int(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull

    private fun JsonObject.bool(key: String): Boolean? =
        (this[key] as? JsonPrimitive)?.let { if (it.isString) null else it.content.toBooleanStrictOrNull() }
}
