package com.bookween.core.model

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.intOrNull

/**
 * One article, exactly as `GET /api/v1/articles/{slugOrId}` sends it.
 *
 * Only the fields the reader draws. The response carries two dozen — comments,
 * suggested articles, the viewer's own state — and taking all of them would
 * mean this type changes every time any of them does.
 *
 * `publishedAt` is the ISO instant and `publishedDate` the server's own en-US
 * formatting of it. Both are kept: the app formats from the instant in the
 * device's locale, and the formatted one is the fallback while there is no
 * locale-aware formatter yet.
 */
data class ArticleDto(
    val id: String,
    val slug: String?,
    val title: String,
    val subtitle: String?,
    val authorName: String,
    val authorImage: String?,
    val authorBadgeSlug: String?,
    val publishedAt: String?,
    val publishedDate: String?,
    val readMinutes: Int?,
    val viewCount: Int?,
    val likeCount: Int?,
    val coverImageUrl: String?,
    val coverImageAlt: String?,
    val coverImageCredit: String?,
    val isMembersOnly: Boolean,
    /** Set when the reader is being shown a teaser rather than the whole piece. */
    val paywalled: Boolean,
    val content: TiptapDocument,
    /**
     * The body's JSON, exactly as it arrived.
     *
     * Kept beside the parsed [content] so a cache can store what the SERVER
     * said rather than what this build understood of it. A cache holding
     * parsed blocks would have to be migrated every time the parser learns a
     * node type; holding the original means an updated app re-reads old rows
     * correctly, and an older one is no worse off than it was.
     */
    val contentJson: String,

    // ---- who wrote it, and what this reader has done about it -------------

    val authorId: String,
    /** The profile code, so the byline can open `/id/{code}`. */
    val authorCode: String?,
    /** The canonical URL, built by the server. Never guessed from the slug. */
    val shareUrl: String?,
    /** Every comment on the article, replies included. */
    val commentCount: Int,
    val isBookmarked: Boolean,
    /** "like", "dislike", or null. A dislike is per-reader and never global. */
    val reaction: String?,
    val isFollowingAuthor: Boolean,
    /**
     * Whether the reader is the author.
     *
     * Not vanity: a writer must not be offered Follow on their own byline, and
     * their own view is never counted toward their own numbers server-side —
     * a client that offered the buttons anyway would just be lying about what
     * the taps do.
     */
    val isAuthor: Boolean,
    /** The first page of the thread, sent with the article so it draws at once. */
    val comments: CommentPageDto?,
    /**
     * What to read next, chosen by the server.
     *
     * The same cards the feed draws, and the same list the web's Related
     * Articles rail shows — `getSuggestedPosts`, filtered by the reader's own
     * languages. It has been in this response the whole time under
     * `suggested`; the app simply never read it, so an article ended at its
     * last paragraph and offered a reader nowhere to go.
     */
    val suggested: List<PostPreviewDto>,
)

/**
 * Reads that response.
 *
 * Total, like [TiptapParser] and for the same reason: a field the server stops
 * sending, or sends as a different type, must not crash a reader mid-article.
 * Only [ArticleDto.title] is required — an article with no title is not an
 * article — and everything else has a defensible absence.
 */
object ArticleParser {
    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    fun parse(raw: String?): ArticleDto? {
        if (raw.isNullOrBlank()) return null
        val root = runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject ?: return null
        val title = root.string("title") ?: return null
        val author = root["author"] as? JsonObject
        val viewer = root["viewer"] as? JsonObject
        return ArticleDto(
            id = root.string("id").orEmpty(),
            slug = root.string("slug"),
            title = title,
            subtitle = root.string("subtitle"),
            authorName = author?.string("name").orEmpty(),
            authorImage = author?.string("image"),
            authorBadgeSlug = author?.string("badgeSlug"),
            publishedAt = root.string("publishedAt"),
            publishedDate = root.string("publishedDate"),
            readMinutes = root.int("readMinutes"),
            viewCount = root.int("viewCount"),
            likeCount = root.int("likeCount"),
            coverImageUrl = root.string("coverImageUrl"),
            coverImageAlt = root.string("coverImageAlt"),
            coverImageCredit = root.string("coverImageCredit"),
            isMembersOnly = root.bool("isMembersOnly") ?: false,
            // `paywall` is an object when the reader is locked out and null
            // otherwise, so its PRESENCE is the flag. Reading it as a boolean
            // would silently be false forever.
            paywalled = root["paywall"] is JsonObject,
            content = TiptapParser.parse(root["content"]),
            contentJson = root["content"]?.toString() ?: "",
            authorId = author?.string("id").orEmpty(),
            authorCode = author?.string("code"),
            shareUrl = root.string("shareUrl"),
            commentCount = (root["comments"] as? JsonObject)?.int("totalCount") ?: 0,
            isBookmarked = viewer?.bool("isBookmarked") ?: false,
            reaction = viewer?.string("reaction"),
            isFollowingAuthor = viewer?.bool("isFollowingAuthor") ?: false,
            isAuthor = viewer?.bool("isAuthor") ?: false,
            comments = CommentParser.pageOf(root["comments"] as? JsonObject),
            suggested = FeedParser.postsFrom(root["suggested"]),
        )
    }

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun JsonObject.int(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull

    private fun JsonObject.bool(key: String): Boolean? =
        (this[key] as? JsonPrimitive)?.let { if (it.isString) null else it.content.toBooleanStrictOrNull() }
}
