package com.bookween.core.model

/**
 * One row of the Chats list, as `GET /api/messages` sends it.
 *
 * `preview` is EMPTY for an encrypted last message and that is not a bug to
 * work around: the server cannot write a preview for text it cannot read. The
 * ciphertext travels beside it, with the envelope addressed to the asking
 * device, so the list decrypts its own previews in one round trip. A client
 * that skips that draws a column of blank rows.
 */
data class ConversationDto(
    val id: String,
    val name: String,
    val initials: String,
    /** A literal hex the server chose, not an index into a palette. */
    val color: String,
    val image: String?,
    /** `/id/{code}`, or null when the profile row is missing. */
    val profileHref: String?,
    val badgeSlug: String?,
    val otherUserId: String,
    val online: Boolean,
    val lastSeenAt: String?,
    /** ISO, for a phone that must format in the reader's own language. */
    val lastMessageAt: String?,
    val preview: String,
    val unread: Boolean,
    val isRequest: Boolean,
    val previewEncrypted: Boolean,
    val previewCiphertext: String?,
    val previewSenderDeviceId: String?,
    val previewWrappedKey: String?,
    val muted: Boolean,
    val lastMessageFromMe: Boolean,
)

/** One message in a thread. [text] is ciphertext when [encrypted]. */
data class ChatMessageDto(
    val id: String,
    /** "me" or "them", decided server-side against the session. */
    val from: String,
    val text: String,
    val encrypted: Boolean,
    /** Which device sealed it. Null means it predates per-device keys. */
    val senderDeviceId: String?,
    /** The content key wrapped for the asking device, or null if it was not addressed. */
    val wrappedKey: String?,
    val createdAt: String,
) {
    val isMine: Boolean get() = from == "me"
}

data class MessagePageDto(
    val messages: List<ChatMessageDto>,
    val hasEarlier: Boolean,
    val otherLastReadAt: String?,
)

/** One of the reader's own devices, from `GET /api/v1/me/devices`. */
data class MessageDeviceDto(
    val deviceId: String,
    /** Null when the device never named itself. Never invented. */
    val label: String?,
    val addedAt: String,
    val lastSeenAt: String,
)

/** The two sets of keys a conversation needs. */
data class ConversationKeysDto(
    val peerUserId: String,
    val peerDevices: List<DeviceKey>,
    val ownOtherDevices: List<DeviceKey>,
)
