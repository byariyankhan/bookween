package com.bookween.core.network

import com.bookween.core.model.EditorBlock
import com.bookween.core.model.TiptapParser
import com.bookween.core.model.TiptapWriter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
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
    val updatedAt: String,
)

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

interface WriteSource {
    suspend fun gate(): WriterGate
    suspend fun drafts(): List<DraftSummaryDto>
    suspend fun draft(id: String): DraftResult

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
    ): SaveDraftResult

    suspend fun publish(id: String, visibility: String?): PublishResult
    suspend fun deleteDraft(id: String): Boolean
}

class HttpWriteSource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : WriteSource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(30, TimeUnit.SECONDS)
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
    ): SaveDraftResult = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            title?.let { put("title", it) }
            subtitle?.let { put("subtitle", it) }
            blocks?.let { put("content", TiptapWriter.toJson(it)) }
            primaryCategory?.let { put("categoryTags", buildJsonArray { add(it) }) }
            topicTags?.let { tags -> put("topicTags", buildJsonArray { tags.forEach { add(it) } }) }
            language?.let { put("language", it) }
            visibility?.let { put("visibility", it) }
            coverImageUrl?.let { put("coverImageUrl", it) }
            coverImageCredit?.let { put("coverImageCredit", it) }
            coverImageAlt?.let { put("coverImageAlt", it) }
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

    override suspend fun deleteDraft(id: String): Boolean = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/articles/$id")
            .delete()
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        runCatching { client.newCall(request).execute().use { it.isSuccessful } }.getOrDefault(false)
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

    private fun JsonObject.strings(key: String): List<String> =
        (this[key] as? JsonArray).orEmpty().mapNotNull {
            (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content
        }

    private companion object {
        val JSON_MEDIA = "application/json".toMediaType()
        const val WRITER_ONLY =
            "Only verified writers can write articles. Apply for verification from your profile."
    }
}
