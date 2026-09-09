package com.bookween.core.network

import com.bookween.core.model.FeedPageDto
import com.bookween.core.model.FeedParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/** A page of the home feed. */
interface FeedSource {
    suspend fun page(cursor: FeedCursor): FeedResult
}

/**
 * Where the next page starts.
 *
 * Two shapes, because the server has two, and the difference is not an
 * implementation detail:
 *
 * - A GUEST's feed is the same ranking for everyone, so it pages by [offset].
 * - A SIGNED-IN reader's ranking is personal and moves as they read, so an
 *   offset would drift between pages. That feed pages by the ids already shown
 *   ([excludeIds]) and the server returns the best of what is left.
 *
 * Modelling this as one "page number" would quietly break the signed-in feed,
 * which is the one most readers will have.
 */
data class FeedCursor(
    val offset: Int = 0,
    val excludeIds: List<String> = emptyList(),
) {
    /**
     * The server caps the exclude list, and past that cap it stops advancing.
     * A client that keeps asking is answered `hasMore: false` — but only
     * because that was fixed server-side; a client should not rely on a server
     * to stop it.
     */
    val exhausted: Boolean get() = offset >= MAX_PAGED || excludeIds.size >= MAX_PAGED

    companion object {
        /** HOME_FEED_MAX_EXCLUDE in apps/web/src/server/home-feed.ts. */
        const val MAX_PAGED = 480
    }
}

sealed interface FeedResult {
    data class Page(val page: FeedPageDto) : FeedResult
    data class RateLimited(val retryAfterSeconds: Int?) : FeedResult
    data class Offline(val cause: String) : FeedResult
    data class Failed(val reason: String) : FeedResult
}

class HttpFeedSource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : FeedSource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(30, TimeUnit.SECONDS)
        .build()

    override suspend fun page(cursor: FeedCursor): FeedResult = withContext(Dispatchers.IO) {
        // POST, not GET, and that is the server's design: a signed-in reader's
        // page is defined by the ids they have already seen, and that list does
        // not fit in a URL.
        val body = buildString {
            append("""{"offset":${cursor.offset},"excludeIds":[""")
            append(cursor.excludeIds.joinToString(",") { "\"${it.replace("\"", "")}\"" })
            append("]}")
        }.toRequestBody("application/json".toMediaType())

        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/feed/page")
            .post(body)
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()

        try {
            client.newCall(request).execute().use { response ->
                when (response.code) {
                    in 200..299 -> FeedParser.parse(response.body?.string())
                        ?.let { FeedResult.Page(it) }
                        ?: FeedResult.Failed("the response was not a feed page")
                    429 -> FeedResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                    else -> FeedResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            FeedResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }
}
