package com.bookween.core.network

import com.bookween.core.model.DiscoveryParser
import com.bookween.core.model.SearchResultsDto
import com.bookween.core.model.TaxonomyDto
import com.bookween.core.model.TaxonomyHubDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

/** Search, the taxonomy, and one hub. */
interface DiscoverySource {
    suspend fun search(query: String): SearchResult
    suspend fun taxonomy(): TaxonomyResult
    suspend fun hub(kind: String, slug: String, page: Int = 1): HubResult
}

sealed interface SearchResult {
    data class Found(val results: SearchResultsDto) : SearchResult
    data class RateLimited(val retryAfterSeconds: Int?) : SearchResult
    data class Offline(val cause: String) : SearchResult
    data class Failed(val reason: String) : SearchResult
}

sealed interface TaxonomyResult {
    data class Found(val taxonomy: TaxonomyDto) : TaxonomyResult
    data class Offline(val cause: String) : TaxonomyResult
    data class Failed(val reason: String) : TaxonomyResult
}

sealed interface HubResult {
    data class Found(val hub: TaxonomyHubDto) : HubResult
    data object NotFound : HubResult
    data class RateLimited(val retryAfterSeconds: Int?) : HubResult
    data class Offline(val cause: String) : HubResult
    data class Failed(val reason: String) : HubResult
}

class HttpDiscoverySource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : DiscoverySource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(30, TimeUnit.SECONDS)
        .build()

    override suspend fun search(query: String): SearchResult = withContext(Dispatchers.IO) {
        // A Bengali query is the common case here, so encoding is not an edge
        // case: `q=নদী` unencoded never reaches the server as a search at all.
        call("/api/search?q=${encode(query)}") { code, body ->
            when (code) {
                in 200..299 -> DiscoveryParser.search(body)
                    ?.let { SearchResult.Found(it) } ?: SearchResult.Failed("not a search response")
                429 -> SearchResult.RateLimited(null)
                else -> SearchResult.Failed("HTTP $code")
            }
        } ?: SearchResult.Offline("no connection")
    }

    override suspend fun taxonomy(): TaxonomyResult = withContext(Dispatchers.IO) {
        call("/api/taxonomy") { code, body ->
            when (code) {
                in 200..299 -> DiscoveryParser.taxonomy(body)
                    ?.let { TaxonomyResult.Found(it) } ?: TaxonomyResult.Failed("not a taxonomy response")
                else -> TaxonomyResult.Failed("HTTP $code")
            }
        } ?: TaxonomyResult.Offline("no connection")
    }

    override suspend fun hub(kind: String, slug: String, page: Int): HubResult = withContext(Dispatchers.IO) {
        call("/api/v1/taxonomy/${encode(kind)}/${encode(slug)}?page=$page") { code, body ->
            when (code) {
                in 200..299 -> DiscoveryParser.hub(body)
                    ?.let { HubResult.Found(it) } ?: HubResult.Failed("not a hub response")
                404 -> HubResult.NotFound
                429 -> HubResult.RateLimited(null)
                else -> HubResult.Failed("HTTP $code")
            }
        } ?: HubResult.Offline("no connection")
    }

    /** Null means the request never reached a server — the caller decides what that is called. */
    private inline fun <T> call(path: String, body: (Int, String?) -> T): T? {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}$path")
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        return try {
            client.newCall(request).execute().use { response -> body(response.code, response.body?.string()) }
        } catch (_: IOException) {
            null
        }
    }

    // URLEncoder is FORM encoding: it writes "+" for a space, which is wrong in
    // a path segment and merely lucky in a query string. %20 is right in both.
    private fun encode(value: String) = URLEncoder.encode(value, Charsets.UTF_8).replace("+", "%20")
}
