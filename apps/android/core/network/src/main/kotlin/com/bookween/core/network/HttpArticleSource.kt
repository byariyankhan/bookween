package com.bookween.core.network

import com.bookween.core.model.ArticleParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

/**
 * The real one: `GET /api/v1/articles/{slugOrId}`.
 *
 * [token] is the app's session token, presented as `Authorization: Bearer`.
 * Reading a public article needs none, so it is a lambda rather than a
 * constructor value — a signed-out reader passes null and a signed-in one's
 * token is read at call time rather than captured when the client was built.
 */
class HttpArticleSource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : ArticleSource {

    /**
     * OkHttp stays inside this class.
     *
     * It used to be a constructor parameter with a default, which put
     * `OkHttpClient` in the public signature — and :app then failed to compile
     * with "Cannot access class 'okhttp3.OkHttpClient'", because the dependency
     * is `implementation` and does not reach a consumer's classpath. The right
     * fix was not to export okhttp but to stop leaking it: nothing outside this
     * file should have to know what does the fetching.
     *
     * The timeouts are stated rather than inherited. This audience reads on
     * mobile data, where a request does not fail so much as hang, and a reader
     * staring at a spinner with no end is worse served than one told they are
     * offline.
     */
    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(30, TimeUnit.SECONDS)
        .build()

    override suspend fun article(slugOrId: String): ArticleResult = withContext(Dispatchers.IO) {
        // Bookween's slugs are Bengali, so they are percent-encoded. Building
        // the URL by string concatenation would send raw UTF-8 in a request
        // line and the server would never see the article.
        val encoded = URLEncoder.encode(slugOrId, Charsets.UTF_8).replace("+", "%20")
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/v1/articles/$encoded")
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()

        try {
            client.newCall(request).execute().use { response ->
                when (response.code) {
                    in 200..299 -> {
                        val body = response.body?.string()
                        ArticleParser.parse(body)
                            ?.let { ArticleResult.Found(it) }
                            ?: ArticleResult.Failed("the response was not an article")
                    }
                    401 -> ArticleResult.NotAuthenticated
                    403 -> ArticleResult.NotVerified
                    404 -> ArticleResult.NotFound
                    429 -> ArticleResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                    else -> ArticleResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            // Everything that never reached a server: no route, DNS, a dropped
            // connection, a timeout. Distinct from a 5xx, because this one is
            // worth a retry button and that one is not.
            ArticleResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }
}
