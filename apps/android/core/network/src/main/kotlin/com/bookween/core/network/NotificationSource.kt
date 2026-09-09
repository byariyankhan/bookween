package com.bookween.core.network

import com.bookween.core.model.NotificationDto
import com.bookween.core.model.NotificationParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

sealed interface NotificationsResult {
    data class Found(val notifications: List<NotificationDto>) : NotificationsResult
    data object NotAuthenticated : NotificationsResult
    data object NotVerified : NotificationsResult
    data class Offline(val cause: String) : NotificationsResult
    data class Failed(val reason: String) : NotificationsResult
}

/**
 * What happened to this reader while they were away.
 *
 * The only channel there is. Bookween sends no email for any of this — the
 * founder's call, the email budget is small — so a notification this screen
 * does not draw is a decision the reader never learns about. That is why the
 * parser keeps a row for a type it does not recognise rather than dropping it.
 */
interface NotificationSource {
    suspend fun notifications(): NotificationsResult
    suspend fun markRead(id: String): Boolean
    suspend fun markAllRead(): Boolean
}

class HttpNotificationSource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : NotificationSource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(30, TimeUnit.SECONDS)
        .build()

    override suspend fun notifications(): NotificationsResult = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/notifications")
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                when (response.code) {
                    in 200..299 -> NotificationParser.parse(response.body?.string())
                        ?.let { NotificationsResult.Found(it) }
                        ?: NotificationsResult.Failed("not a notification list")
                    401 -> NotificationsResult.NotAuthenticated
                    403 -> NotificationsResult.NotVerified
                    else -> NotificationsResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            NotificationsResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun markRead(id: String): Boolean = post("/api/notifications/$id/read")

    override suspend fun markAllRead(): Boolean = post("/api/notifications/read-all")

    private suspend fun post(path: String): Boolean = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}$path")
            .post("".toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        runCatching { client.newCall(request).execute().use { it.isSuccessful } }.getOrDefault(false)
    }

    private companion object {
        val JSON_MEDIA = "application/json".toMediaType()
    }
}
