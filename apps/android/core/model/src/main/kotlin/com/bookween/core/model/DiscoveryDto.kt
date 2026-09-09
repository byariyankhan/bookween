package com.bookween.core.model

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.intOrNull

/** What a search turned up. Articles are the same cards the feed sends. */
data class SearchResultsDto(
    val articles: List<PostPreviewDto>,
    val writers: List<WriterResultDto>,
)

data class WriterResultDto(
    val id: String,
    val name: String,
    val code: String?,
    val image: String?,
    val badgeSlug: String?,
    val followers: Int,
    val articles: Int,
    /** The writer's own one-line description. The row draws it under the name. */
    val bio: String,
    /** Whether the CALLER follows them, so the row's button starts correct. */
    val isFollowing: Boolean,
    /** The server's initials, which know how to initial a Bengali name. */
    val initials: String,
    /** `avatar-N`, the server's own palette slot for this writer. */
    val colour: String?,
)

/**
 * A category or a topic, as `/api/taxonomy` lists them.
 *
 * [primary] is a TOPIC's category slug and is null on a category. It is not
 * decoration: the editor's topic picker and the publish flow's Topics step
 * both show only the topics belonging to the chosen category, because the
 * server drops the rest — `topicTags` is "filtered to active topics of that
 * primary" on every draft save — and a chip that vanishes when saved is worse
 * than one that was never offered.
 */
data class TaxonomyEntryDto(
    val slug: String,
    val label: String,
    val primary: String? = null,
)

data class TaxonomyDto(
    val categories: List<TaxonomyEntryDto>,
    val topics: List<TaxonomyEntryDto>,
)

/** One hub — a category or a topic — and the articles in it. */
data class TaxonomyHubDto(
    val kind: String,
    val slug: String,
    val label: String,
    /** Category only: the topics inside it, so a reader can narrow without another request. */
    val topics: List<TaxonomyEntryDto>,
    /** Topic only: where it sits, so a reader can go up a level. */
    val parentSlug: String?,
    val parentLabel: String?,
    val posts: List<PostPreviewDto>,
    val total: Int,
    val page: Int,
    val pageCount: Int,
)

/**
 * Reads the discovery endpoints.
 *
 * Article results reuse [FeedParser]'s card shape rather than a second parser:
 * `/api/search` really does send the same PostPreview the feed sends, and two
 * parsers for one shape is two places for it to drift.
 */
object DiscoveryParser {
    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    fun search(raw: String?): SearchResultsDto? {
        val root = root(raw) ?: return null
        return SearchResultsDto(
            // `articles`, not `posts` — search names the array differently.
            // Reading it through FeedParser.parse would have quietly returned
            // NOTHING, because that requires a `posts` key.
            articles = FeedParser.postsFrom(root["articles"]),
            writers = (root["writers"] as? JsonArray).orEmpty().mapNotNull { writer(it as? JsonObject ?: return@mapNotNull null) },
        )
    }

    fun taxonomy(raw: String?): TaxonomyDto? {
        val root = root(raw) ?: return null
        val categories = entries(root["categories"])
        val topics = entries(root["topics"])
        // Neither present at all means this was not a taxonomy response.
        if (root["categories"] == null && root["topics"] == null) return null
        return TaxonomyDto(categories = categories, topics = topics)
    }

    fun hub(raw: String?): TaxonomyHubDto? {
        val root = root(raw) ?: return null
        val kind = root.string("kind") ?: return null
        val slug = root.string("slug") ?: return null
        return TaxonomyHubDto(
            kind = kind,
            slug = slug,
            label = root.string("label") ?: slug,
            topics = entries(root["topics"]),
            parentSlug = root.string("parentSlug"),
            parentLabel = root.string("parentLabel"),
            // A hub names it `posts`, the same as the feed.
            posts = FeedParser.postsFrom(root["posts"]),
            total = root.int("total") ?: 0,
            page = root.int("page") ?: 1,
            pageCount = root.int("pageCount") ?: 1,
        )
    }

    private fun writer(node: JsonObject): WriterResultDto? {
        val name = node.string("name") ?: return null
        return WriterResultDto(
            id = node.string("id").orEmpty(),
            name = name,
            code = node.string("code") ?: node.string("username"),
            image = node.string("image"),
            badgeSlug = node.string("badgeSlug"),
            followers = node.int("followers") ?: 0,
            articles = node.int("articles") ?: 0,
            bio = node.string("bio").orEmpty(),
            isFollowing = node.bool("isFollowing") ?: false,
            initials = node.string("initials").orEmpty(),
            colour = node.string("color"),
        )
    }

    private fun entries(element: kotlinx.serialization.json.JsonElement?): List<TaxonomyEntryDto> =
        (element as? JsonArray).orEmpty().mapNotNull {
            val node = it as? JsonObject ?: return@mapNotNull null
            val slug = node.string("slug") ?: return@mapNotNull null
            TaxonomyEntryDto(
                slug = slug,
                label = node.string("label") ?: slug,
                primary = node.string("primary"),
            )
        }

    private fun root(raw: String?): JsonObject? {
        if (raw.isNullOrBlank()) return null
        return runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject
    }

    private fun JsonArray?.orEmpty(): JsonArray = this ?: JsonArray(emptyList())

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun JsonObject.int(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull

    private fun JsonObject.bool(key: String): Boolean? =
        (this[key] as? JsonPrimitive)?.let { if (it.isString) null else it.content.toBooleanStrictOrNull() }
}
