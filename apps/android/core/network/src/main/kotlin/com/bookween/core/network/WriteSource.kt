package com.bookween.core.network

import com.bookween.core.model.EditorBlock
import com.bookween.core.model.TiptapParser
import com.bookween.core.model.TiptapWriter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * Whether this account may write, and what it is waiting on.
 *
 * Four outcomes, not two — the gate's own shape. `verifiedCategory` is the
 * whole decision; everything else decides which screen a refused writer sees.
 */
sealed interface WriterGate {
    /** Verified. The editor opens. */
    data class Allowed(val categorySlug: String, val categoryLabel: String?) : WriterGate

    /** Applied, and waiting. */
    data class Pending(val categoryName: String, val submittedAt: String?) : WriterGate

    /** Never applied, or applied and refused. The verification sheet. */
    data class NotAllowed(val lastDecisionReason: String?) : WriterGate

    data object NotAuthenticated : WriterGate
    data class Offline(val cause: String) : WriterGate
    data class Failed(val reason: String) : WriterGate
}

/** One unpublished post in the drafts list. */
data class DraftSummaryDto(val id: String, val title: String, val updatedAt: String)

/** A draft, opened. */
data class DraftDto(
    val id: String,
    val title: String,
    val subtitle: String?,
    val blocks: List<EditorBlock>,
    val primaryCategory: String?,
    val topicTags: List<String>,
    val coverImageUrl: String?,
    val coverImageCredit: String?,
    val coverImageAlt: String?,
    val language: String?,
    val visibility: String,
    /** The series this article belongs to, or null for "No series". */
    val seriesId: String?,
    /**
     * The writer's own keywords.
     *
     * Empty is a real answer and not a missing one: the publish endpoint reads
     * the article and fills them in when the writer left them empty, which is
     * what the field's helper line on the site promises.
     */
    val keywords: List<String>,
    /**
     * Already live.
     *
     * The draft read used to 404 for a published row, so this could only ever
     * have been false; the site's own editor opens a live article and says
     * "Update", and now so does this.
     */
    val isPublished: Boolean,
    val updatedAt: String,
)

/** One of the writer's series, as the editor's picker lists it. */
data class SeriesOptionDto(val id: String, val title: String)

sealed interface SeriesListResult {
    data class Found(val series: List<SeriesOptionDto>) : SeriesListResult
    data object NotAuthenticated : SeriesListResult

    /** Not a verified writer. The site never draws the picker for one either. */
    data class NotAllowed(val message: String) : SeriesListResult
    data class Offline(val cause: String) : SeriesListResult
    data class Failed(val reason: String) : SeriesListResult
}

sealed interface CreateSeriesResult {
    data class Created(val series: SeriesOptionDto) : CreateSeriesResult

    /** The server's own sentence: no title, too long, or the per-writer cap. */
    data class Refused(val message: String) : CreateSeriesResult
    data object NotAuthenticated : CreateSeriesResult
    data class Offline(val cause: String) : CreateSeriesResult
    data class Failed(val reason: String) : CreateSeriesResult
}

sealed interface DraftResult {
    data class Found(val draft: DraftDto) : DraftResult
    data object NotFound : DraftResult
    data object NotAuthenticated : DraftResult
    data class NotAllowed(val message: String) : DraftResult
    data class Offline(val cause: String) : DraftResult
    data class Failed(val reason: String) : DraftResult
}

/**
 * What a save did.
 *
 * The web's autosave is `fetch(...).catch(() => {})` followed by an
 * unconditional `setSaveStatus("saved")`, so a 401, a 403, a 404 or a 429 all
 * read as "Saved" while the writing goes nowhere. That is the one behaviour
 * on this surface that must NOT be ported, and this type is why it cannot be:
 * there is no way to spell "saved" without the server having said so.
 */
sealed interface SaveDraftResult {
    data class Saved(val savedAt: String) : SaveDraftResult
    data object NotAuthenticated : SaveDraftResult

    /**
     * The writer gate is re-read fresh on every request and can flip
     * mid-session, so this is not a startup condition — it can arrive
     * between two keystrokes.
     */
    data class NotAllowed(val message: String) : SaveDraftResult
    data object NotFound : SaveDraftResult
    data class RateLimited(val retryAfterSeconds: Int?) : SaveDraftResult
    data class Offline(val cause: String) : SaveDraftResult
    data class Failed(val reason: String) : SaveDraftResult
}

/** One reason a draft cannot be published, and the screen that fixes it. */
data class PublishIssueDto(val step: String, val title: String, val detail: String)

sealed interface PublishResult {
    data class Published(val slug: String?) : PublishResult

    /** Every reason at once, which is how the server answers. */
    data class Refused(val issues: List<PublishIssueDto>, val message: String) : PublishResult
    data object NotAuthenticated : PublishResult
    data class NotAllowed(val message: String) : PublishResult
    data class Offline(val cause: String) : PublishResult
    data class Failed(val reason: String) : PublishResult
}

/**
 * What a delete did.
 *
 * `Boolean` was not enough: the drafts sheet stays open on failure and shows
 * the server's own `error` line, so the message has to survive the call.
 */
sealed interface DeleteDraftResult {
    data object Deleted : DeleteDraftResult
    data object NotAuthenticated : DeleteDraftResult

    /** Including 404 — the route answers that for a draft that is not yours. */
    data class Refused(val message: String) : DeleteDraftResult
    data class Offline(val cause: String) : DeleteDraftResult
    data class Failed(val reason: String) : DeleteDraftResult
}

sealed interface ImageUploadResult {
    data class Uploaded(val url: String) : ImageUploadResult
    data object NotAuthenticated : ImageUploadResult

    /** The server's sentence: too large, not an image, storage not configured. */
    data class Refused(val message: String) : ImageUploadResult
    data class Offline(val cause: String) : ImageUploadResult
    data class Failed(val reason: String) : ImageUploadResult
}

/** What the editor may send, and what it must refuse before sending. */
object Uploads {
    const val MAX_IMAGE_BYTES = 4 * 1024 * 1024
    const val MAX_IMAGE_LABEL = "4MB"

    /** The site's toast, character for character. */
    const val TOO_LARGE = "Image is too large (max 4MB)"
    const val UPLOAD_FAILED = "Couldn't upload image — try again."
}

interface WriteSource {
    suspend fun gate(): WriterGate
    suspend fun drafts(): List<DraftSummaryDto>
    suspend fun draft(id: String): DraftResult

    /**
     * The writer's own series, for the editor's picker.
     *
     * `/api/series` is POST-only, so for a while there was nothing to read and
     * the app drew no picker at all. `/api/v1/me/series` — the same endpoint My
     * Series reads — is the list, and it is the writer's whole shelf including
     * the private ones, which is what the site's picker offers too.
     */
    suspend fun series(): SeriesListResult

    /** The picker's "+ New series", through the endpoint the site's uses. */
    suspend fun createSeries(title: String): CreateSeriesResult

    /**
     * Saves only the keys the caller names.
     *
     * The endpoint is a partial update and its own comment says that is
     * load-bearing: a screen that sends every field blanked what another
     * screen had written, and a writer who set a category after typing got
     * their article back empty. Nulls here mean "not sent", never "clear it".
     */
    suspend fun saveDraft(
        id: String,
        title: String? = null,
        subtitle: String? = null,
        blocks: List<EditorBlock>? = null,
        primaryCategory: String? = null,
        topicTags: List<String>? = null,
        language: String? = null,
        visibility: String? = null,
        coverImageUrl: String? = null,
        coverImageCredit: String? = null,
        coverImageAlt: String? = null,
        seriesId: String? = null,
        keywords: List<String>? = null,
        /**
         * The one thing `null` cannot say.
         *
         * Every other parameter reads null as "not sent", which is what keeps
         * a save from blanking a field another screen wrote. But REMOVING a
         * cover has to send the key with a null value — the route's `sent()`
         * is `hasOwnProperty`, so a present-and-null key is exactly how the
         * web clears one. This flag is that key, spelled out, rather than an
         * Optional wrapper on every parameter for the sake of one of them.
         */
        clearCover: Boolean = false,

        /** The same trick for "No series", which is a present-and-null key. */
        clearSeries: Boolean = false,
    ): SaveDraftResult

    suspend fun publish(id: String, visibility: String?): PublishResult
    suspend fun deleteDraft(id: String): DeleteDraftResult

    /**
     * The same call, named for what it also does.
     *
     * `DELETE /api/articles/{id}` does not care whether the row was ever
     * published — it is one definition of "this post is gone", shared with
     * moderation's remove — so an author deleting a live article from their
     * own profile takes this path too. A second method rather than a rename
     * so the drafts list keeps reading as drafts.
     */
    suspend fun deleteArticle(id: String): DeleteDraftResult = deleteDraft(id)

    /**
     * A cover or a body image.
     *
     * The same endpoint the web editor uses, with the same four form parts —
     * `kind` and `articleId` are what let the server build a key that says
     * which article the object belongs to, so they are not optional decoration.
     */
    suspend fun uploadImage(
        articleId: String,
        title: String,
        bytes: ByteArray,
        filename: String,
        mimeType: String,
    ): ImageUploadResult
}

class HttpWriteSource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : WriteSource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        // No call timeout: a four-megabyte upload on a train is not a
        // failure. The connect and read timeouts still bound a dead socket.
        .writeTimeout(60, TimeUnit.SECONDS)
        .build()

    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    override suspend fun gate(): WriterGate = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("/api/verification/applications/me")).execute().use { response ->
                if (response.code == 401) return@use WriterGate.NotAuthenticated
                if (!response.isSuccessful) return@use WriterGate.Failed("HTTP ${response.code}")
                val root = root(response.body?.string()) ?: return@use WriterGate.Failed("not a gate")
                val verified = root.string("verifiedCategory")
                if (verified != null) {
                    return@use WriterGate.Allowed(verified, root.string("verifiedCategoryLabel"))
                }
                val application = root["application"] as? JsonObject
                // The order is the gate's own: verified, then pending, then
                // everything else. A rejected application and no application
                // at all land on the same screen, which is the site's choice.
                if (application?.string("status") == "pending") {
                    WriterGate.Pending(
                        categoryName = application.string("categoryName")
                            ?: application.string("category").orEmpty(),
                        submittedAt = application.string("createdAt"),
                    )
                } else {
                    WriterGate.NotAllowed(application?.string("decisionReason"))
                }
            }
        } catch (e: IOException) {
            WriterGate.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun drafts(): List<DraftSummaryDto> = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("/api/drafts")).execute().use { response ->
                if (!response.isSuccessful) return@use emptyList()
                val root = root(response.body?.string()) ?: return@use emptyList()
                (root["drafts"] as? JsonArray).orEmpty().mapNotNull { element ->
                    val node = element as? JsonObject ?: return@mapNotNull null
                    val id = node.string("id") ?: return@mapNotNull null
                    DraftSummaryDto(
                        id = id,
                        title = node.string("title").orEmpty(),
                        updatedAt = node.string("updatedAt").orEmpty(),
                    )
                }
            }
        } catch (_: IOException) {
            emptyList()
        }
    }

    override suspend fun draft(id: String): DraftResult = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("/api/articles/$id/draft")).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> {
                        val root = root(raw) ?: return@use DraftResult.Failed("not a draft")
                        DraftResult.Found(
                            DraftDto(
                                id = root.string("id") ?: id,
                                title = root.string("title").orEmpty(),
                                subtitle = root.string("subtitle"),
                                // Straight through the reader's own parser, so
                                // an editor can only reopen what the app can
                                // already draw.
                                blocks = TiptapWriter.toBlocks(
                                    TiptapParser.parse((root["content"] as? JsonObject)?.toString()),
                                ),
                                primaryCategory = root.string("primaryCategory"),
                                topicTags = root.strings("topicTags"),
                                coverImageUrl = root.string("coverImageUrl"),
                                coverImageCredit = root.string("coverImageCredit"),
                                coverImageAlt = root.string("coverImageAlt"),
                                language = root.string("language"),
                                visibility = root.string("visibility") ?: "public",
                                seriesId = root.string("seriesId"),
                                keywords = root.strings("keywords"),
                                isPublished = root.bool("isPublished") == true,
                                updatedAt = root.string("updatedAt").orEmpty(),
                            ),
                        )
                    }
                    401 -> DraftResult.NotAuthenticated
                    403 -> DraftResult.NotAllowed(root(raw)?.string("error") ?: WRITER_ONLY)
                    404 -> DraftResult.NotFound
                    else -> DraftResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            DraftResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun series(): SeriesListResult = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("/api/v1/me/series")).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> {
                        val root = root(raw) ?: return@use SeriesListResult.Failed("not a list")
                        SeriesListResult.Found(
                            (root["series"] as? JsonArray).orEmpty().mapNotNull { element ->
                                val node = element as? JsonObject ?: return@mapNotNull null
                                val id = node.string("id") ?: return@mapNotNull null
                                SeriesOptionDto(id, node.string("title").orEmpty())
                            },
                        )
                    }
                    401 -> SeriesListResult.NotAuthenticated
                    403 -> SeriesListResult.NotAllowed(root(raw)?.string("error") ?: WRITER_ONLY)
                    else -> SeriesListResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            SeriesListResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun createSeries(title: String): CreateSeriesResult =
        withContext(Dispatchers.IO) {
            val body = buildJsonObject { put("title", title) }
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/series")
                .post(body.toString().toRequestBody(JSON_MEDIA))
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
                .build()
            try {
                client.newCall(request).execute().use { response ->
                    val raw = response.body?.string()
                    val root = root(raw)
                    when (response.code) {
                        in 200..299 -> {
                            val node = root?.get("series") as? JsonObject
                            val id = node?.string("id")
                            if (id == null) CreateSeriesResult.Failed("no series in the answer")
                            else CreateSeriesResult.Created(
                                SeriesOptionDto(id, node.string("title") ?: title),
                            )
                        }
                        401 -> CreateSeriesResult.NotAuthenticated
                        // 400 is the cap and the title rules; 403 is the writer
                        // gate. Both answer with a sentence written for a
                        // reader, so both are shown rather than replaced.
                        400, 403, 429 -> CreateSeriesResult.Refused(
                            root?.string("error") ?: "Couldn't create the series — try again.",
                        )
                        else -> CreateSeriesResult.Failed("HTTP ${response.code}")
                    }
                }
            } catch (e: IOException) {
                CreateSeriesResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    override suspend fun saveDraft(
        id: String,
        title: String?,
        subtitle: String?,
        blocks: List<EditorBlock>?,
        primaryCategory: String?,
        topicTags: List<String>?,
        language: String?,
        visibility: String?,
        coverImageUrl: String?,
        coverImageCredit: String?,
        coverImageAlt: String?,
        seriesId: String?,
        keywords: List<String>?,
        clearCover: Boolean,
        clearSeries: Boolean,
    ): SaveDraftResult = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            title?.let { put("title", it) }
            subtitle?.let { put("subtitle", it) }
            blocks?.let { put("content", TiptapWriter.toJson(it)) }
            primaryCategory?.let { put("categoryTags", buildJsonArray { add(it) }) }
            topicTags?.let { tags -> put("topicTags", buildJsonArray { tags.forEach { add(it) } }) }
            language?.let { put("language", it) }
            visibility?.let { put("visibility", it) }
            if (clearSeries) put("seriesId", JsonNull) else seriesId?.let { put("seriesId", it) }
            keywords?.let { words -> put("keywords", buildJsonArray { words.forEach { add(it) } }) }
            if (clearCover) {
                put("coverImageUrl", JsonNull)
                put("coverImageCredit", JsonNull)
                put("coverImageAlt", JsonNull)
            } else {
                coverImageUrl?.let { put("coverImageUrl", it) }
                coverImageCredit?.let { put("coverImageCredit", it) }
                coverImageAlt?.let { put("coverImageAlt", it) }
            }
        }

        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/articles/$id/draft")
            .put(body.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()

        try {
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> SaveDraftResult.Saved(
                        root(raw)?.string("savedAt").orEmpty(),
                    )
                    401 -> SaveDraftResult.NotAuthenticated
                    403 -> SaveDraftResult.NotAllowed(root(raw)?.string("error") ?: WRITER_ONLY)
                    404 -> SaveDraftResult.NotFound
                    429 -> SaveDraftResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                    else -> SaveDraftResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            SaveDraftResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun publish(id: String, visibility: String?): PublishResult =
        withContext(Dispatchers.IO) {
            val body = buildJsonObject { visibility?.let { put("visibility", it) } }
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/articles/$id/publish")
                .post(body.toString().toRequestBody(JSON_MEDIA))
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
                .build()
            try {
                client.newCall(request).execute().use { response ->
                    val raw = response.body?.string()
                    val root = root(raw)
                    when (response.code) {
                        in 200..299 -> PublishResult.Published(root?.string("slug"))
                        401 -> PublishResult.NotAuthenticated
                        403 -> PublishResult.NotAllowed(root?.string("error") ?: WRITER_ONLY)
                        400 -> PublishResult.Refused(
                            // Every reason at once — the array IS the
                            // checklist, and showing one at a time would send
                            // a writer round the settings four times.
                            issues = (root?.get("issues") as? JsonArray).orEmpty().mapNotNull { element ->
                                val node = element as? JsonObject ?: return@mapNotNull null
                                PublishIssueDto(
                                    step = node.string("step").orEmpty(),
                                    title = node.string("title").orEmpty(),
                                    detail = node.string("detail").orEmpty(),
                                )
                            },
                            message = root?.string("error") ?: "This article is not ready to publish.",
                        )
                        else -> PublishResult.Failed("HTTP ${response.code}")
                    }
                }
            } catch (e: IOException) {
                PublishResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    override suspend fun deleteDraft(id: String): DeleteDraftResult = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/articles/$id")
            .delete()
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> DeleteDraftResult.Deleted
                    401 -> DeleteDraftResult.NotAuthenticated
                    // 404 is deliberate on that route for a post that is not
                    // yours — not 403. Either way the writer gets the
                    // server's sentence rather than a status code.
                    in 400..499 -> DeleteDraftResult.Refused(
                        root(raw)?.string("error") ?: DELETE_FAILED,
                    )
                    else -> DeleteDraftResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            DeleteDraftResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun uploadImage(
        articleId: String,
        title: String,
        bytes: ByteArray,
        filename: String,
        mimeType: String,
    ): ImageUploadResult = withContext(Dispatchers.IO) {
        // Refused here rather than uploaded and refused there: four megabytes
        // over a phone connection is a long wait for a sentence the app
        // already knew it would get.
        if (bytes.size > Uploads.MAX_IMAGE_BYTES) {
            return@withContext ImageUploadResult.Refused(Uploads.TOO_LARGE)
        }
        val body = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart(
                "file",
                filename,
                bytes.toRequestBody(runCatching { mimeType.toMediaType() }.getOrNull()),
            )
            .addFormDataPart("kind", "article-image")
            .addFormDataPart("articleId", articleId)
            .addFormDataPart("title", title)
            .build()
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/upload/image")
            .post(body)
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> root(raw)?.string("url")
                        ?.let { ImageUploadResult.Uploaded(it) }
                        ?: ImageUploadResult.Failed("no url")
                    401 -> ImageUploadResult.NotAuthenticated
                    in 400..499, 503 -> ImageUploadResult.Refused(
                        root(raw)?.string("error") ?: Uploads.UPLOAD_FAILED,
                    )
                    else -> ImageUploadResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            ImageUploadResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    private fun get(path: String) = Request.Builder()
        .url("${baseUrl.trimEnd('/')}$path")
        .header("Accept", "application/json")
        .apply { token()?.let { header("Authorization", "Bearer $it") } }
        .build()

    private fun root(raw: String?): JsonObject? {
        if (raw.isNullOrBlank()) return null
        return runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject
    }

    private fun JsonArray?.orEmpty(): JsonArray = this ?: JsonArray(emptyList())

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun JsonObject.bool(key: String): Boolean? =
        (this[key] as? JsonPrimitive)?.booleanOrNull

    private fun JsonObject.strings(key: String): List<String> =
        (this[key] as? JsonArray).orEmpty().mapNotNull {
            (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content
        }

    private companion object {
        val JSON_MEDIA = "application/json".toMediaType()
        const val DELETE_FAILED = "Couldn't delete the draft — try again."
        const val WRITER_ONLY =
            "Only verified writers can write articles. Apply for verification from your profile."
    }
}
