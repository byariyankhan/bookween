package com.bookween.core.network

import com.bookween.core.model.ChatMessageDto
import com.bookween.core.model.ConversationDto
import com.bookween.core.model.ConversationKeysDto
import com.bookween.core.model.DeviceKey
import com.bookween.core.model.MessageDeviceDto
import com.bookween.core.model.MessagePageDto
import com.bookween.core.model.PublicKeyJwk
import com.bookween.core.model.SealedMessage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.add
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

sealed interface ConversationsResult {
    data class Found(val conversations: List<ConversationDto>) : ConversationsResult
    data object NotAuthenticated : ConversationsResult

    /** 403 from the email gate. A different screen from being signed out. */
    data object NotVerified : ConversationsResult
    data class Offline(val cause: String) : ConversationsResult
    data class Failed(val reason: String) : ConversationsResult
}

sealed interface ThreadResult {
    data class Found(val page: MessagePageDto) : ThreadResult
    data object NotFound : ThreadResult
    data object NotAuthenticated : ThreadResult
    data object NotVerified : ThreadResult
    data class RateLimited(val retryAfterSeconds: Int?) : ThreadResult
    data class Offline(val cause: String) : ThreadResult
    data class Failed(val reason: String) : ThreadResult
}

sealed interface SendResult {
    data class Sent(val message: ChatMessageDto) : SendResult
    data object NotAuthenticated : SendResult
    data class Refused(val message: String) : SendResult
    data class RateLimited(val retryAfterSeconds: Int?) : SendResult
    data class Offline(val cause: String) : SendResult
    data class Failed(val reason: String) : SendResult
}

sealed interface ConversationKeysResult {
    data class Found(val keys: ConversationKeysDto) : ConversationKeysResult

    /** Not a participant, or no such conversation. The server does not tell them apart. */
    data object NotFound : ConversationKeysResult
    data object NotAuthenticated : ConversationKeysResult
    data class Offline(val cause: String) : ConversationKeysResult
    data class Failed(val reason: String) : ConversationKeysResult
}

sealed interface PeerDevicesResult {
    data class Found(val byConversation: Map<String, List<DeviceKey>>) : PeerDevicesResult
    data object NotAuthenticated : PeerDevicesResult
    data class Offline(val cause: String) : PeerDevicesResult
    data class Failed(val reason: String) : PeerDevicesResult
}

sealed interface DevicesResult {
    data class Found(val devices: List<MessageDeviceDto>) : DevicesResult
    data object NotAuthenticated : DevicesResult
    data class Offline(val cause: String) : DevicesResult
    data class Failed(val reason: String) : DevicesResult
}

/**
 * Messaging over HTTP. No crypto here and none anywhere near here.
 *
 * [send] takes a [SealedMessage] OR plain text and the two are separate
 * parameters rather than one string with a flag, because a caller that can
 * pass the wrong one is a caller that will. `sealed` is what this app sends;
 * `plain` exists for the one case the product still has — see the comment on
 * [send].
 */
interface MessageSource {
    /**
     * The Chats list. [deviceId] is not optional in practice: without it the
     * server cannot join in the envelope addressed to this device and every
     * encrypted preview arrives blank.
     */
    suspend fun conversations(deviceId: String?): ConversationsResult

    suspend fun thread(
        conversationId: String,
        deviceId: String?,
        after: String? = null,
        before: String? = null,
    ): ThreadResult

    /**
     * Send one message.
     *
     * EXACTLY ONE of [sealed] and [plain] may be non-null, and the app only
     * ever passes [sealed]. Plaintext is reachable here because the product
     * still contains plaintext messages written before encryption existed and
     * the endpoint still accepts them — not because this client may fall back
     * to it. It must not: a message the writer believes is protected must
     * never go out unprotected.
     */
    suspend fun send(
        conversationId: String,
        senderDeviceId: String?,
        sealed: SealedMessage? = null,
        plain: String? = null,
    ): SendResult

    suspend fun conversationKeys(conversationId: String, deviceId: String): ConversationKeysResult

    /**
     * Every device in every conversation this reader is in, in one call.
     *
     * The Chats list needs them all at once: the server writes `preview: ""`
     * for an encrypted last message because it cannot read one, so the list
     * decrypts its own previews. Asking per row would be one request per row
     * on the screen that is supposed to be cheap.
     */
    suspend fun allConversationDevices(): PeerDevicesResult

    /** Announce this device's public point. Called on every launch, not only when minted. */
    suspend fun publishKey(deviceId: String, jwk: PublicKeyJwk, label: String?): Boolean

    suspend fun markRead(conversationId: String): Boolean
    suspend fun setMuted(conversationId: String, muted: Boolean): Boolean

    /** "accept" or "decline" a message request. Replying IS accepting, server-side too. */
    suspend fun respondToRequest(conversationId: String, accept: Boolean): Boolean

    suspend fun deleteConversation(conversationId: String): Boolean

    /**
     * Block someone.
     *
     * Irreversible from here: `POST`/`DELETE /api/users/[id]/block` both
     * exist but there is NO GET, so a client cannot list who it has blocked —
     * the unblock screen is a server-rendered page. Blocking also deletes the
     * follows both ways, the friend request and every shared conversation with
     * all its messages, and restores none of it. The screen says so before it
     * asks.
     */
    suspend fun block(userId: String): Boolean

    /**
     * Open (or find) the conversation with someone.
     *
     * Find-or-create, so pressing New chat on a person you already talk to
     * lands in the thread you already have rather than starting a second one.
     * Returns null when the server refused — you cannot message yourself, and
     * you cannot message someone who blocked you.
     */
    suspend fun startConversation(userId: String): String?

    /** The reader's own devices, and the way to retire one. */
    suspend fun devices(): DevicesResult
    suspend fun revokeDevice(deviceId: String): Boolean
}

class HttpMessageSource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : MessageSource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(30, TimeUnit.SECONDS)
        .build()

    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    override suspend fun conversations(deviceId: String?): ConversationsResult =
        withContext(Dispatchers.IO) {
            val url = url("/api/messages") { if (deviceId != null) addQueryParameter("deviceId", deviceId) }
                ?: return@withContext ConversationsResult.Failed("bad url")
            try {
                client.newCall(get(url)).execute().use { response ->
                    val raw = response.body?.string()
                    when (response.code) {
                        in 200..299 -> {
                            val root = root(raw)
                                ?: return@use ConversationsResult.Failed("not a conversation list")
                            ConversationsResult.Found(
                                (root["conversations"] as? JsonArray).orEmpty()
                                    .mapNotNull { conversation(it as? JsonObject) },
                            )
                        }
                        401 -> ConversationsResult.NotAuthenticated
                        403 -> ConversationsResult.NotVerified
                        else -> ConversationsResult.Failed("HTTP ${response.code}")
                    }
                }
            } catch (e: IOException) {
                ConversationsResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    override suspend fun thread(
        conversationId: String,
        deviceId: String?,
        after: String?,
        before: String?,
    ): ThreadResult = withContext(Dispatchers.IO) {
        val url = url("/api/messages/$conversationId") {
            if (deviceId != null) addQueryParameter("deviceId", deviceId)
            // `after` wins over `before` server-side; sending both would be a
            // request whose meaning depends on a rule written elsewhere.
            if (after != null) addQueryParameter("after", after)
            else if (before != null) addQueryParameter("before", before)
        } ?: return@withContext ThreadResult.Failed("bad url")
        try {
            client.newCall(get(url)).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> {
                        val root = root(raw) ?: return@use ThreadResult.Failed("not a page")
                        ThreadResult.Found(
                            MessagePageDto(
                                messages = (root["messages"] as? JsonArray).orEmpty()
                                    .mapNotNull { message(it as? JsonObject) },
                                hasEarlier = root.bool("hasEarlier") ?: false,
                                otherLastReadAt = root.string("otherLastReadAt"),
                            ),
                        )
                    }
                    401 -> ThreadResult.NotAuthenticated
                    403 -> ThreadResult.NotVerified
                    404 -> ThreadResult.NotFound
                    429 -> ThreadResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                    else -> ThreadResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            ThreadResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun send(
        conversationId: String,
        senderDeviceId: String?,
        sealed: SealedMessage?,
        plain: String?,
    ): SendResult = withContext(Dispatchers.IO) {
        require((sealed == null) != (plain == null)) {
            "send exactly one of a sealed message and plain text"
        }
        val body = buildJsonObject {
            if (sealed != null) {
                // The ciphertext is base64 and is NOT trimmed — the server
                // trims plain text and must not trim this, because a trimmed
                // base64 string is a different value.
                put("text", sealed.ciphertext)
                put("encrypted", true)
                senderDeviceId?.let { put("senderDeviceId", it) }
                put(
                    "envelopes",
                    buildJsonArray {
                        for (envelope in sealed.envelopes) {
                            add(
                                buildJsonObject {
                                    put("deviceId", envelope.deviceId)
                                    put("wrappedKey", envelope.wrappedKey)
                                },
                            )
                        }
                    },
                )
            } else {
                put("text", plain.orEmpty())
            }
        }
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/messages/$conversationId")
            .post(body.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> message((root(raw)?.get("message")) as? JsonObject)
                        ?.let { SendResult.Sent(it) }
                        ?: SendResult.Failed("no message in the reply")
                    401 -> SendResult.NotAuthenticated
                    429 -> SendResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                    in 400..499 -> SendResult.Refused(
                        root(raw)?.string("error") ?: "Couldn't send that message.",
                    )
                    else -> SendResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            SendResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun conversationKeys(
        conversationId: String,
        deviceId: String,
    ): ConversationKeysResult = withContext(Dispatchers.IO) {
        val url = url("/api/messages/$conversationId/key") { addQueryParameter("deviceId", deviceId) }
            ?: return@withContext ConversationKeysResult.Failed("bad url")
        try {
            client.newCall(get(url)).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> {
                        val root = root(raw) ?: return@use ConversationKeysResult.Failed("not keys")
                        ConversationKeysResult.Found(
                            ConversationKeysDto(
                                peerUserId = root.string("userId").orEmpty(),
                                peerDevices = deviceKeys(root["peerDevices"]),
                                ownOtherDevices = deviceKeys(root["ownOtherDevices"]),
                            ),
                        )
                    }
                    401 -> ConversationKeysResult.NotAuthenticated
                    404 -> ConversationKeysResult.NotFound
                    else -> ConversationKeysResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            ConversationKeysResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun allConversationDevices(): PeerDevicesResult = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("${baseUrl.trimEnd('/')}/api/messages/keys/peers")).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> {
                        val root = root(raw) ?: return@use PeerDevicesResult.Failed("not a key list")
                        PeerDevicesResult.Found(
                            (root["conversations"] as? JsonArray).orEmpty()
                                .mapNotNull { element ->
                                    val node = element as? JsonObject ?: return@mapNotNull null
                                    val id = node.string("conversationId") ?: return@mapNotNull null
                                    id to deviceKeys(node["devices"])
                                }
                                .toMap(),
                        )
                    }
                    401 -> PeerDevicesResult.NotAuthenticated
                    else -> PeerDevicesResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            PeerDevicesResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun publishKey(
        deviceId: String,
        jwk: PublicKeyJwk,
        label: String?,
    ): Boolean = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            put(
                "publicKeyJwk",
                buildJsonObject {
                    put("kty", jwk.kty)
                    put("crv", jwk.crv)
                    put("x", jwk.x)
                    put("y", jwk.y)
                },
            )
            put("deviceId", deviceId)
            label?.let { put("label", it) }
        }
        post("/api/messages/keys", body)
    }

    override suspend fun markRead(conversationId: String): Boolean =
        post("/api/messages/$conversationId/read", buildJsonObject { })

    override suspend fun setMuted(conversationId: String, muted: Boolean): Boolean =
        post("/api/messages/$conversationId/mute", buildJsonObject { put("muted", muted) })

    override suspend fun respondToRequest(conversationId: String, accept: Boolean): Boolean =
        post(
            "/api/messages/$conversationId/request",
            buildJsonObject { put("action", if (accept) "accept" else "decline") },
        )

    override suspend fun deleteConversation(conversationId: String): Boolean =
        withContext(Dispatchers.IO) {
            delete("/api/messages/$conversationId")
        }

    override suspend fun block(userId: String): Boolean =
        post("/api/users/$userId/block", buildJsonObject { })

    override suspend fun startConversation(userId: String): String? = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/conversations")
            .post(buildJsonObject { put("userId", userId) }.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        runCatching {
            client.newCall(request).execute().use { response ->
                if (!response.isSuccessful) null
                else root(response.body?.string())?.string("conversationId")
            }
        }.getOrNull()
    }

    override suspend fun devices(): DevicesResult = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("${baseUrl.trimEnd('/')}/api/v1/me/devices")).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> {
                        val root = root(raw) ?: return@use DevicesResult.Failed("not a device list")
                        DevicesResult.Found(
                            (root["devices"] as? JsonArray).orEmpty().mapNotNull { element ->
                                val node = element as? JsonObject ?: return@mapNotNull null
                                val id = node.string("deviceId") ?: return@mapNotNull null
                                MessageDeviceDto(
                                    deviceId = id,
                                    label = node.string("label"),
                                    addedAt = node.string("addedAt").orEmpty(),
                                    lastSeenAt = node.string("lastSeenAt").orEmpty(),
                                )
                            },
                        )
                    }
                    401 -> DevicesResult.NotAuthenticated
                    else -> DevicesResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            DevicesResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun revokeDevice(deviceId: String): Boolean = withContext(Dispatchers.IO) {
        delete("/api/v1/me/devices/$deviceId")
    }

    // ---- plumbing ---------------------------------------------------------

    private fun url(path: String, build: okhttp3.HttpUrl.Builder.() -> Unit): String? =
        "${baseUrl.trimEnd('/')}$path".toHttpUrlOrNull()?.newBuilder()?.apply(build)?.build()?.toString()

    private fun get(url: String) = Request.Builder()
        .url(url)
        .header("Accept", "application/json")
        .apply { token()?.let { header("Authorization", "Bearer $it") } }
        .build()

    private suspend fun post(path: String, body: JsonObject): Boolean = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}$path")
            .post(body.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        runCatching { client.newCall(request).execute().use { it.isSuccessful } }.getOrDefault(false)
    }

    private fun delete(path: String): Boolean {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}$path")
            .delete()
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        return runCatching { client.newCall(request).execute().use { it.isSuccessful } }
            .getOrDefault(false)
    }

    private fun conversation(node: JsonObject?): ConversationDto? {
        if (node == null) return null
        val id = node.string("id") ?: return null
        return ConversationDto(
            id = id,
            name = node.string("name").orEmpty(),
            initials = node.string("initials").orEmpty(),
            color = node.string("color").orEmpty(),
            image = node.string("image"),
            profileHref = node.string("profileHref"),
            badgeSlug = node.string("badgeSlug"),
            otherUserId = node.string("otherUserId").orEmpty(),
            online = node.bool("online") ?: false,
            lastSeenAt = node.string("lastSeenAt"),
            lastMessageAt = node.string("lastMessageAt"),
            preview = node.string("preview").orEmpty(),
            unread = node.bool("unread") ?: false,
            isRequest = node.bool("isRequest") ?: false,
            previewEncrypted = node.bool("previewEncrypted") ?: false,
            previewCiphertext = node.string("previewCiphertext"),
            previewSenderDeviceId = node.string("previewSenderDeviceId"),
            previewWrappedKey = node.string("previewWrappedKey"),
            muted = node.bool("muted") ?: false,
            lastMessageFromMe = node.bool("lastMessageFromMe") ?: false,
        )
    }

    private fun message(node: JsonObject?): ChatMessageDto? {
        if (node == null) return null
        val id = node.string("id") ?: return null
        return ChatMessageDto(
            id = id,
            from = node.string("from") ?: "them",
            text = node.string("text").orEmpty(),
            encrypted = node.bool("encrypted") ?: false,
            senderDeviceId = node.string("senderDeviceId"),
            wrappedKey = node.string("wrappedKey"),
            createdAt = node.string("createdAt").orEmpty(),
        )
    }

    private fun deviceKeys(element: kotlinx.serialization.json.JsonElement?): List<DeviceKey> =
        (element as? JsonArray).orEmpty().mapNotNull { entry ->
            val node = entry as? JsonObject ?: return@mapNotNull null
            val id = node.string("deviceId") ?: return@mapNotNull null
            val jwk = node["publicKeyJwk"] as? JsonObject ?: return@mapNotNull null
            DeviceKey(
                deviceId = id,
                publicKeyJwk = PublicKeyJwk(
                    kty = jwk.string("kty") ?: return@mapNotNull null,
                    crv = jwk.string("crv") ?: return@mapNotNull null,
                    x = jwk.string("x") ?: return@mapNotNull null,
                    y = jwk.string("y") ?: return@mapNotNull null,
                ),
            )
        }

    private fun root(raw: String?): JsonObject? {
        if (raw.isNullOrBlank()) return null
        return runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject
    }

    private fun JsonArray?.orEmpty(): JsonArray = this ?: JsonArray(emptyList())

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun JsonObject.bool(key: String): Boolean? = (this[key] as? JsonPrimitive)?.booleanOrNull

    private companion object {
        val JSON_MEDIA = "application/json".toMediaType()
    }
}
