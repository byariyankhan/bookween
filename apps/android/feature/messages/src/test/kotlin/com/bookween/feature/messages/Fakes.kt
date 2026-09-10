package com.bookween.feature.messages

import com.bookween.core.model.ChatMessageDto
import com.bookween.core.model.ConversationDto
import com.bookween.core.model.ConversationKeysDto
import com.bookween.core.model.DeviceKey
import com.bookween.core.model.MessageDeviceDto
import com.bookween.core.model.PublicKeyJwk
import com.bookween.core.model.SealedMessage
import com.bookween.core.network.ConversationKeysResult
import com.bookween.core.network.ConversationsResult
import com.bookween.core.network.DevicesResult
import com.bookween.core.network.MessageSource
import com.bookween.core.network.PeerDevicesResult
import com.bookween.core.network.SendResult
import com.bookween.core.network.ThreadResult

class FakeMessageSource(
    var keys: ConversationKeysResult = ConversationKeysResult.NotFound,
    var conversations: ConversationsResult = ConversationsResult.Found(emptyList()),
    var thread: ThreadResult = ThreadResult.NotFound,
    var send: SendResult = SendResult.Failed("unset"),
    var devices: DevicesResult = DevicesResult.Found(emptyList()),
) : MessageSource {
    val sent = mutableListOf<Triple<String, SealedMessage?, String?>>()
    var published = 0

    override suspend fun conversations(deviceId: String?) = conversations
    override suspend fun thread(
        conversationId: String,
        deviceId: String?,
        after: String?,
        before: String?,
    ) = thread

    override suspend fun send(
        conversationId: String,
        senderDeviceId: String?,
        sealed: SealedMessage?,
        plain: String?,
    ): SendResult {
        sent += Triple(conversationId, sealed, plain)
        return send
    }

    override suspend fun conversationKeys(conversationId: String, deviceId: String) = keys
    override suspend fun allConversationDevices() = PeerDevicesResult.Found(emptyMap())
    override suspend fun publishKey(deviceId: String, jwk: PublicKeyJwk, label: String?): Boolean {
        published++
        return true
    }
    override suspend fun markRead(conversationId: String) = true
    override suspend fun setMuted(conversationId: String, muted: Boolean) = true
    override suspend fun respondToRequest(conversationId: String, accept: Boolean) = true
    override suspend fun deleteConversation(conversationId: String) = true
    override suspend fun block(userId: String) = true
    override suspend fun startConversation(userId: String): String? = "c-new"
    override suspend fun devices() = devices
    override suspend fun revokeDevice(deviceId: String) = true
}

fun keysOf(peer: List<DeviceKey>, ownOthers: List<DeviceKey> = emptyList()) =
    ConversationKeysDto("u2", peer, ownOthers)

fun conversation(
    id: String = "c1",
    name: String = "আরিয়ান খান",
    unread: Boolean = false,
    isRequest: Boolean = false,
    online: Boolean = false,
    preview: String = "",
    previewEncrypted: Boolean = false,
    previewCiphertext: String? = null,
    previewSenderDeviceId: String? = null,
    previewWrappedKey: String? = null,
    lastMessageFromMe: Boolean = false,
    profileHref: String? = "/id/ariyan70",
    muted: Boolean = false,
    /** Null is a conversation nobody has said anything in yet. */
    lastMessageAt: String? = "2026-09-09T11:00:00Z",
) = ConversationDto(
    id = id, name = name, initials = "আখ", color = "#1e7864", image = null,
    profileHref = profileHref, badgeSlug = "author", otherUserId = "u2", online = online,
    lastSeenAt = null, lastMessageAt = lastMessageAt, preview = preview,
    unread = unread, isRequest = isRequest, previewEncrypted = previewEncrypted,
    previewCiphertext = previewCiphertext, previewSenderDeviceId = previewSenderDeviceId,
    previewWrappedKey = previewWrappedKey, muted = muted, lastMessageFromMe = lastMessageFromMe,
)

fun chatMessage(
    id: String = "m1",
    from: String = "them",
    text: String = "hello",
    encrypted: Boolean = false,
    senderDeviceId: String? = null,
    wrappedKey: String? = null,
    createdAt: String = "2026-09-09T11:00:00Z",
) = ChatMessageDto(id, from, text, encrypted, senderDeviceId, wrappedKey, createdAt)

fun device(id: String, label: String? = null) =
    MessageDeviceDto(id, label, "2026-09-01T10:00:00Z", "2026-09-09T10:00:00Z")
