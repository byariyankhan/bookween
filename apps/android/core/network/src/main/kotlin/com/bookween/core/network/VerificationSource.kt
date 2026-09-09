package com.bookween.core.network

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
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/** One category a writer can apply under, and what that badge would mean. */
data class VerificationCategoryDto(
    val slug: String,
    val name: String,
    val publicLabel: String?,
    val meaning: String?,
    val criteria: String?,
)

sealed interface CategoriesResult {
    data class Found(val categories: List<VerificationCategoryDto>) : CategoriesResult

    /**
     * The site swallows this — `.catch(() => {})` leaves the select reading
     * "Loading categories…" forever. Named here so the screen can say
     * something instead of lying about still loading.
     */
    data class Failed(val reason: String) : CategoriesResult
    data class Offline(val cause: String) : CategoriesResult
}

/** What `/api/verification/documents` accepts, and what it says when it does not. */
object VerificationDocuments {
    const val MAX_BYTES = 4 * 1024 * 1024
    const val TOO_LARGE = "File is too large (max 4MB)."
    const val UPLOAD_FAILED = "Couldn't upload that file — try again."

    /** PDF, JPG, PNG — the route's own list, and the picker's filter. */
    val MIME_TYPES = arrayOf("application/pdf", "image/jpeg", "image/png")
}

sealed interface DocumentResult {
    data class Uploaded(val documentId: String) : DocumentResult
    data object NotAuthenticated : DocumentResult

    /** The server's own sentence, shown as-is. It names the actual limit. */
    data class Refused(val message: String) : DocumentResult
    data class Offline(val cause: String) : DocumentResult
    data class Failed(val reason: String) : DocumentResult
}

sealed interface ApplyResult {
    data class Submitted(val id: String) : ApplyResult
    data object NotAuthenticated : ApplyResult

    /** 400 and 409 both arrive as a sentence written for the applicant. */
    data class Refused(val message: String) : ApplyResult
    data class Offline(val cause: String) : ApplyResult
    data class Failed(val reason: String) : ApplyResult
}

/**
 * The three calls behind "Apply Now".
 *
 * A gate sheet whose only button dead-ends turns a product rule into a wall,
 * so this is the whole flow the web form runs: the open categories, an
 * optional supporting document, and the application itself.
 */
interface VerificationSource {
    suspend fun categories(): CategoriesResult

    /**
     * One supporting file. Optional on purpose — the web form sends
     * `documentIds: documentId ? [documentId] : []`, so an application with
     * nothing attached is a normal application, not a broken one.
     */
    suspend fun uploadDocument(bytes: ByteArray, filename: String, mimeType: String): DocumentResult

    suspend fun apply(category: String, notes: String, documentIds: List<String>): ApplyResult
}

class HttpVerificationSource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : VerificationSource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        // A 4MB document over a phone connection is not a 20-second read.
        .readTimeout(60, TimeUnit.SECONDS)
        .callTimeout(120, TimeUnit.SECONDS)
        .build()

    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    override suspend fun categories(): CategoriesResult = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/verification/categories")
            .header("Accept", "application/json")
            // Public on the allowlist, so no credential is required — but the
            // header costs nothing and keeps one shape for every call.
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                if (!response.isSuccessful) return@use CategoriesResult.Failed("HTTP ${response.code}")
                val root = root(response.body?.string())
                    ?: return@use CategoriesResult.Failed("not a category list")
                CategoriesResult.Found(
                    (root["categories"] as? JsonArray).orEmpty().mapNotNull { element ->
                        val node = element as? JsonObject ?: return@mapNotNull null
                        val slug = node.string("slug") ?: return@mapNotNull null
                        VerificationCategoryDto(
                            slug = slug,
                            name = node.string("name") ?: slug,
                            publicLabel = node.string("publicLabel"),
                            meaning = node.string("meaning"),
                            criteria = node.string("criteria"),
                        )
                    },
                )
            }
        } catch (e: IOException) {
            CategoriesResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun uploadDocument(
        bytes: ByteArray,
        filename: String,
        mimeType: String,
    ): DocumentResult = withContext(Dispatchers.IO) {
        val body = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart(
                "file",
                filename,
                bytes.toRequestBody(mimeType.toMediaTypeOrNull()),
            )
            .build()
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/verification/documents")
            .post(body)
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> root(raw)?.string("documentId")
                        ?.let { DocumentResult.Uploaded(it) }
                        ?: DocumentResult.Failed("no documentId")
                    401 -> DocumentResult.NotAuthenticated
                    // 400, 403, 429 and 503 are all sentences written for a
                    // person — the size limit, the accepted types, "try again
                    // in a bit", "not configured yet". Rewriting them would
                    // lose the only specific thing the reply contains.
                    in 400..499, 503 -> DocumentResult.Refused(
                        root(raw)?.string("error") ?: "Couldn't upload that file — try again.",
                    )
                    else -> DocumentResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            DocumentResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun apply(
        category: String,
        notes: String,
        documentIds: List<String>,
    ): ApplyResult = withContext(Dispatchers.IO) {
        val payload = buildJsonObject {
            put("category", category)
            put("notes", notes)
            put("documentIds", buildJsonArray { documentIds.forEach { add(it) } })
        }
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/verification/applications")
            .post(payload.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> ApplyResult.Submitted(root(raw)?.string("id").orEmpty())
                    401 -> ApplyResult.NotAuthenticated
                    // 409 "You already have an application under review." is
                    // the one a racing applicant sees, and it is the most
                    // useful sentence on the screen. Not an error to hide.
                    in 400..499 -> ApplyResult.Refused(
                        root(raw)?.string("error")
                            ?: "Couldn't submit your application — try again.",
                    )
                    else -> ApplyResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            ApplyResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    private fun String.toMediaTypeOrNull() =
        runCatching { toMediaType() }.getOrNull()

    private fun root(raw: String?): JsonObject? {
        if (raw.isNullOrBlank()) return null
        return runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject
    }

    private fun JsonArray?.orEmpty(): JsonArray = this ?: JsonArray(emptyList())

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private companion object {
        val JSON_MEDIA = "application/json".toMediaType()
    }
}
