package com.bookween.core.network

import com.bookween.core.model.CommentDto
import com.bookween.core.model.CommentPageDto
import com.bookween.core.model.CommentParser
import com.bookween.core.model.CommentSort
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.put
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/** What a reader did to an article, and what the server made of it. */
sealed interface ReactionResult {
    data class Applied(val value: String?, val likeCount: Int) : ReactionResult
    data object NotAuthenticated : ReactionResult
    data object NotFound : ReactionResult
    data class RateLimited(val retryAfterSeconds: Int?) : ReactionResult
    data class Offline(val cause: String) : ReactionResult
    data class Failed(val reason: String) : ReactionResult
}

sealed interface BookmarkResult {
    data class Set(val bookmarked: Boolean) : BookmarkResult
    data object NotAuthenticated : BookmarkResult
    data object NotFound : BookmarkResult
    data class Offline(val cause: String) : BookmarkResult
    data class Failed(val reason: String) : BookmarkResult
}

sealed interface CommentsResult {
    data class Found(val page: CommentPageDto) : CommentsResult
    data object NotFound : CommentsResult
    data class RateLimited(val retryAfterSeconds: Int?) : CommentsResult
    data class Offline(val cause: String) : CommentsResult
    data class Failed(val reason: String) : CommentsResult
}

sealed interface PostCommentResult {
    data class Posted(val comment: CommentDto) : PostCommentResult
    data object NotAuthenticated : PostCommentResult

    /** The server's own sentence: empty, too long, a reply to a reply. */
    data class Refused(val message: String) : PostCommentResult
    data class RateLimited(val retryAfterSeconds: Int?) : PostCommentResult
    data class Offline(val cause: String) : PostCommentResult
    data class Failed(val reason: String) : PostCommentResult
}

/**
 * Everything a reader can do to an article that is not reading it.
 *
 * Separate from [ArticleSource] because the article is CACHED and none of this
 * is: a like answered from a cache is a like that did not happen, and a
 * bookmark that appears offline and vanishes on the next load is worse than a
 * button that says it could not.
 */
/**
 * The two things a read can become, in the server's own words.
 *
 * An enum rather than a string because there are exactly two and the route
 * rejects anything else: `stage must be 'meaningful' or 'completed'`. The
 * wire spelling lives here so no caller has to remember it.
 */
enum class ReadStage(val wire: String) {
    /** 30s of active dwell AND 40% of the body scrolled past. */
    MEANINGFUL("meaningful"),

    /** The end of the body reached, after that same 30s. */
    COMPLETED("completed"),
}

interface EngagementSource {
    /** `null` clears the reaction. The reply carries the article's new like count. */
    suspend fun react(articleId: String, value: String?): ReactionResult

    suspend fun setBookmarked(articleId: String, bookmarked: Boolean): BookmarkResult

    /**
     * A view, counted once by the server's own rules.
     *
     * Fire and forget: nothing on the screen depends on the answer, and a
     * reader whose view did not count should not be told about it.
     */
    suspend fun countView(articleId: String)

    /**
     * That this reader got somewhere real in the article.
     *
     * A STAGE, not a percentage — `POST /api/articles/[id]/read-progress`
     * takes `{ stage: "meaningful" | "completed" }` and nothing else. This
     * used to send `{ percent, seconds }`, which the route rejected with a
     * 400 every single time; because it is fire-and-forget, the rejection was
     * invisible and no read this app ever made reached `meaningfulAt` or
     * `completedAt`. Those are ranking-critical (weight 3 and 5 in
     * `feed-ranking.ts`), so an article read on a phone counted for nothing.
     *
     * The server records each stage once per reader per article and ignores a
     * repeat, so a caller may send the same stage twice without checking.
     */
    suspend fun reportReadProgress(articleId: String, stage: ReadStage)

    /** Records that the article was shared. The sheet is the platform's. */
    suspend fun countShare(articleId: String)

    suspend fun comments(
        articleId: String,
        sort: CommentSort = CommentSort.RECENT,
        offset: Int = 0,
        limit: Int = CommentParser.PAGE_SIZE,
    ): CommentsResult

    suspend fun postComment(articleId: String, body: String, parentId: String?): PostCommentResult

    suspend fun likeComment(commentId: String, liked: Boolean): Boolean
    suspend fun editComment(commentId: String, body: String): Boolean
    suspend fun deleteComment(commentId: String): Boolean
}

class HttpEngagementSource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : EngagementSource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(30, TimeUnit.SECONDS)
        .build()

    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    override suspend fun react(articleId: String, value: String?): ReactionResult =
        withContext(Dispatchers.IO) {
            val body = buildJsonObject {
                // A cleared reaction is the key present with null, not the key
                // missing — the route reads `value` and validates it against
                // "like" | "dislike" | null.
                if (value == null) put("value", JsonNull) else put("value", value)
            }
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/articles/$articleId/reaction")
                .put(body.toString().toRequestBody(JSON_MEDIA))
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
                .build()
            try {
                client.newCall(request).execute().use { response ->
                    val raw = response.body?.string()
                    when (response.code) {
                        in 200..299 -> {
                            val root = root(raw) ?: return@use ReactionResult.Failed("no reaction")
                            ReactionResult.Applied(
                                value = root.string("value"),
                                likeCount = root.int("likeCount") ?: 0,
                            )
                        }
                        401 -> ReactionResult.NotAuthenticated
                        404 -> ReactionResult.NotFound
                        429 -> ReactionResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                        else -> ReactionResult.Failed("HTTP ${response.code}")
                    }
                }
            } catch (e: IOException) {
                ReactionResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    override suspend fun setBookmarked(articleId: String, bookmarked: Boolean): BookmarkResult =
        withContext(Dispatchers.IO) {
            val request = Request.Builder()
                .apply {
                    if (bookmarked) {
                        url("${baseUrl.trimEnd('/')}/api/bookmarks")
                        post(
                            buildJsonObject { put("postId", articleId) }
                                .toString()
                                .toRequestBody(JSON_MEDIA),
                        )
                    } else {
                        url("${baseUrl.trimEnd('/')}/api/bookmarks/$articleId")
                        delete()
                    }
                }
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
                .build()
            try {
                client.newCall(request).execute().use { response ->
                    val raw = response.body?.string()
                    when (response.code) {
                        in 200..299 -> BookmarkResult.Set(
                            root(raw)?.bool("bookmarked") ?: bookmarked,
                        )
                        401 -> BookmarkResult.NotAuthenticated
                        404 -> BookmarkResult.NotFound
                        else -> BookmarkResult.Failed("HTTP ${response.code}")
                    }
                }
            } catch (e: IOException) {
                BookmarkResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    override suspend fun countView(articleId: String) {
        fireAndForget("/api/articles/$articleId/view", buildJsonObject { })
    }

    override suspend fun reportReadProgress(articleId: String, stage: ReadStage) {
        fireAndForget(
            "/api/articles/$articleId/read-progress",
            buildJsonObject { put("stage", stage.wire) },
        )
    }

    override suspend fun countShare(articleId: String) {
        fireAndForget("/api/articles/$articleId/share", buildJsonObject { })
    }

    override suspend fun comments(
        articleId: String,
        sort: CommentSort,
        offset: Int,
        limit: Int,
    ): CommentsResult = withContext(Dispatchers.IO) {
        val url = "${baseUrl.trimEnd('/')}/api/articles/$articleId/comments".toHttpUrlOrNull()
            ?.newBuilder()
            ?.addQueryParameter("sort", sort.wire)
            ?.addQueryParameter("offset", offset.toString())
            ?.addQueryParameter("limit", limit.toString())
            ?.build()
            ?.toString()
            ?: return@withContext CommentsResult.Failed("bad url")
        try {
            client.newCall(get(url)).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> CommentParser.page(raw)
                        ?.let { CommentsResult.Found(it) }
                        ?: CommentsResult.Failed("not a comment page")
                    404 -> CommentsResult.NotFound
                    429 -> CommentsResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                    else -> CommentsResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            CommentsResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun postComment(
        articleId: String,
        body: String,
        parentId: String?,
    ): PostCommentResult = withContext(Dispatchers.IO) {
        val payload = buildJsonObject {
            put("body", body)
            parentId?.let { put("parentId", it) }
        }
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/articles/$articleId/comments")
            .post(payload.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> {
                        val root = root(raw)
                        // The route answers with the comment it wrote, so the
                        // thread grows without a refetch.
                        CommentParser.comment((root?.get("comment") as? JsonObject) ?: root)
                            ?.let { PostCommentResult.Posted(it) }
                            ?: PostCommentResult.Failed("no comment in the reply")
                    }
                    401 -> PostCommentResult.NotAuthenticated
                    429 -> PostCommentResult.RateLimited(
                        response.header("Retry-After")?.toIntOrNull(),
                    )
                    in 400..499 -> PostCommentResult.Refused(
                        root(raw)?.string("error") ?: "Couldn't post that comment.",
                    )
                    else -> PostCommentResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            PostCommentResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun likeComment(commentId: String, liked: Boolean): Boolean =
        withContext(Dispatchers.IO) {
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/comments/$commentId/like")
                .apply {
                    if (liked) post("".toRequestBody(JSON_MEDIA)) else delete()
                }
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
                .build()
            runCatching { client.newCall(request).execute().use { it.isSuccessful } }
                .getOrDefault(false)
        }

    override suspend fun editComment(commentId: String, body: String): Boolean =
        withContext(Dispatchers.IO) {
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/comments/$commentId")
                .put(
                    buildJsonObject { put("body", body) }.toString().toRequestBody(JSON_MEDIA),
                )
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
                .build()
            runCatching { client.newCall(request).execute().use { it.isSuccessful } }
                .getOrDefault(false)
        }

    override suspend fun deleteComment(commentId: String): Boolean = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/comments/$commentId")
            .delete()
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        runCatching { client.newCall(request).execute().use { it.isSuccessful } }
            .getOrDefault(false)
    }

    /**
     * A call whose answer nothing draws.
     *
     * The view count, the read progress and the share are all recorded rather
     * than reported: a reader is not told their view did not count, and a
     * failure here must never surface as an error over an article they are
     * reading.
     */
    private suspend fun fireAndForget(path: String, body: JsonObject) = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}$path")
            .post(body.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        runCatching { client.newCall(request).execute().close() }
        Unit
    }

    private fun get(url: String) = Request.Builder()
        .url(url)
        .header("Accept", "application/json")
        .apply { token()?.let { header("Authorization", "Bearer $it") } }
        .build()

    private fun root(raw: String?): JsonObject? {
        if (raw.isNullOrBlank()) return null
        return runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject
    }

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun JsonObject.int(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull

    private fun JsonObject.bool(key: String): Boolean? = (this[key] as? JsonPrimitive)?.booleanOrNull

    private companion object {
        val JSON_MEDIA = "application/json".toMediaType()
    }
}
