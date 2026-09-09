package com.bookween.core.model

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.intOrNull

/** One card in the feed, as `POST /api/feed/page` sends it. */
data class PostPreviewDto(
    val id: String,
    val slug: String?,
    val title: String,
    val excerpt: String?,
    val topic: String?,
    val thumbnailUrl: String?,
    val authorName: String,
    val authorImage: String?,
    val authorBadgeSlug: String?,
    val readMinutes: Int,
    /**
     * The ISO instant. The app formats from this in the device's locale.
     *
     * It was not always here: on the web this field held the en-GB SHORT string
     * while the same name on the article route held the instant — one name, two
     * formats. Fixed server-side, and the formatted label moved to
     * [publishedShort].
     */
    val publishedAt: String?,
    /** The site's own label ("26 Aug 2026"), used until a locale formatter exists. */
    val publishedShort: String?,
    val views: Int,
    val likes: Int,
    val comments: Int,
    val membersOnly: Boolean,
)

/** A page of the feed, and whether asking again would bring more. */
data class FeedPageDto(
    val posts: List<PostPreviewDto>,
    val hasMore: Boolean,
)

/**
 * Reads a feed page. Total, like the other parsers here.
 *
 * A card missing a title is dropped rather than drawn blank — one bad row must
 * not cost a reader the whole feed.
 */
object FeedParser {
    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    fun parse(raw: String?): FeedPageDto? {
        if (raw.isNullOrBlank()) return null
        val root = runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject ?: return null
        val posts = (root["posts"] as? JsonArray) ?: return null
        return FeedPageDto(
            posts = posts.mapNotNull { post(it as? JsonObject ?: return@mapNotNull null) },
            // Absent means "do not ask again". Defaulting to true would page a
            // cache-backed client forever against a server that stopped sending
            // it — the same shape of bug the signed-out web feed had.
            hasMore = root.bool("hasMore") ?: false,
        )
    }

    /**
     * The cards out of any array of them.
     *
     * Public because the feed is not the only thing that sends this shape:
     * `/api/search` sends the same cards under `articles`, and a taxonomy hub
     * under `posts`. One parser for one shape — a second would be a second
     * place for it to drift.
     */
    fun postsFrom(element: kotlinx.serialization.json.JsonElement?): List<PostPreviewDto> =
        (element as? JsonArray)?.mapNotNull { post(it as? JsonObject ?: return@mapNotNull null) }.orEmpty()

    private fun post(node: JsonObject): PostPreviewDto? {
        val title = node.string("title") ?: return null
        val author = node["author"] as? JsonObject
        val stats = node["stats"] as? JsonObject
        return PostPreviewDto(
            id = node.string("id").orEmpty(),
            slug = node.string("slug"),
            title = title,
            excerpt = node.string("excerpt"),
            topic = node.string("topic"),
            thumbnailUrl = node.string("thumbnailUrl"),
            authorName = author?.string("name").orEmpty(),
            authorImage = author?.string("image"),
            authorBadgeSlug = author?.string("badgeSlug"),
            readMinutes = node.int("readMinutes") ?: 0,
            publishedAt = node.string("publishedAt"),
            publishedShort = node.string("publishedShort"),
            views = stats?.int("views") ?: 0,
            likes = stats?.int("likes") ?: 0,
            comments = stats?.int("comments") ?: 0,
            membersOnly = node.string("visibility") == "members",
        )
    }

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun JsonObject.int(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull

    private fun JsonObject.bool(key: String): Boolean? =
        (this[key] as? JsonPrimitive)?.let { if (it.isString) null else it.content.toBooleanStrictOrNull() }
}
