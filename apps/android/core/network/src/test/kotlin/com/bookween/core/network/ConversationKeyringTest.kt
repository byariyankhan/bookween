package com.bookween.core.network

import com.bookween.core.model.ChatMessageDto
import com.bookween.core.model.ConversationDto
import com.bookween.core.model.ConversationKeysDto
import com.bookween.core.model.DeviceKey
import com.bookween.core.model.EcMessageIdentity
import com.bookween.core.model.MessageCrypto
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertTrue

/**
 * Which of the four things happened to a message, and never the wrong one.
 *
 * "Sent before this device was authorized" and "this message can't be opened
 * on this device" are different sentences: the first is the forward-only rule
 * working, the second is a device that lost its key. Telling a reader the
 * second when the first is true tells them their history is gone when it is
 * not.
 */
class ConversationKeyringTest {

    private val phone = EcMessageIdentity.generate("phone")
    private val laptop = EcMessageIdentity.generate("laptop")
    private val peer = EcMessageIdentity.generate("peer-phone")
    private val peerLegacy = EcMessageIdentity.generate(MessageCrypto.LEGACY_DEVICE_ID)

    private fun keyring(
        peerDevices: List<EcMessageIdentity> = listOf(peer),
        ownOthers: List<EcMessageIdentity> = emptyList(),
    ) = ConversationKeyring(
        identity = phone,
        keys = ConversationKeysDto(
            peerUserId = "u2",
            peerDevices = peerDevices.map { DeviceKey(it.deviceId, it.publicKeyJwk) },
            ownOtherDevices = ownOthers.map { DeviceKey(it.deviceId, it.publicKeyJwk) },
        ),
    )

    private fun message(
        text: String,
        encrypted: Boolean = true,
        senderDeviceId: String? = null,
        wrappedKey: String? = null,
        from: String = "them",
    ) = ChatMessageDto("m1", from, text, encrypted, senderDeviceId, wrappedKey, "2026-09-09T12:00:00Z")

    @Test
    fun `the target list is the peer, this reader's others, and this device`() {
        val keyring = keyring(ownOthers = listOf(laptop))
        assertEquals(
            listOf("peer-phone", "laptop", "phone"),
            keyring.targets.map { it.deviceId },
        )
        assertTrue(keyring.hasPeerDevice)
    }

    @Test
    fun `a message from the peer opens`() {
        val keyring = keyring()
        val sealed = MessageCrypto.seal(
            peer,
            listOf(DeviceKey(phone.deviceId, phone.publicKeyJwk)),
            "নদীর ধারে দেখা হবে",
        )!!
        val opened = keyring.open(
            message(
                sealed.ciphertext,
                senderDeviceId = peer.deviceId,
                wrappedKey = sealed.envelopes.single().wrappedKey,
            ),
        )
        assertEquals(OpenedMessage.Text("নদীর ধারে দেখা হবে"), opened)
    }

    @Test
    fun `this device reads back what it sent itself`() {
        // The sender wraps an envelope for ITSELF, deriving against its own
        // key. Without that, a restart would leave a writer unable to read
        // their own thread — the server only returns the envelope addressed to
        // the device that asked.
        val keyring = keyring()
        val sealed = keyring.seal("এইটা আমি পাঠিয়েছি")!!
        val mine = sealed.envelopes.single { it.deviceId == phone.deviceId }
        assertEquals(
            OpenedMessage.Text("এইটা আমি পাঠিয়েছি"),
            keyring.open(
                message(
                    sealed.ciphertext,
                    senderDeviceId = phone.deviceId,
                    wrappedKey = mine.wrappedKey,
                    from = "me",
                ),
            ),
        )
    }

    @Test
    fun `no envelope for this device is the forward-only rule, not a failure`() {
        val keyring = keyring()
        assertEquals(
            OpenedMessage.BeforeThisDevice,
            keyring.open(message("ciphertext", senderDeviceId = peer.deviceId, wrappedKey = null)),
        )
    }

    @Test
    fun `an envelope that will not open is a different thing entirely`() {
        // A device that lost its own key. The sentence a reader sees for this
        // must not be the sentence for the case above.
        val keyring = keyring()
        val stranger = EcMessageIdentity.generate("stranger")
        val sealed = MessageCrypto.seal(
            peer,
            listOf(DeviceKey(phone.deviceId, stranger.publicKeyJwk)),
            "not for you",
        )!!
        assertEquals(
            OpenedMessage.Unopenable,
            keyring.open(
                message(
                    sealed.ciphertext,
                    senderDeviceId = peer.deviceId,
                    wrappedKey = sealed.envelopes.single().wrappedKey,
                ),
            ),
        )
    }

    @Test
    fun `a message from before encryption existed is readable, and says so`() {
        val keyring = keyring()
        assertEquals(
            OpenedMessage.Plaintext("written in 2026, before any of this"),
            keyring.open(message("written in 2026, before any of this", encrypted = false)),
        )
    }

    @Test
    fun `a pre-0075 message derives against the PEER's legacy row`() {
        // The bug this class is shaped to prevent. Here the reader's own
        // device id is even MADE "legacy" so a lookup by id would find itself,
        // exactly as it does in the browser.
        val legacySelf = EcMessageIdentity.generate(MessageCrypto.LEGACY_DEVICE_ID)
        val keyring = ConversationKeyring(
            identity = legacySelf,
            keys = ConversationKeysDto(
                peerUserId = "u2",
                peerDevices = listOf(DeviceKey(MessageCrypto.LEGACY_DEVICE_ID, peerLegacy.publicKeyJwk)),
                ownOtherDevices = emptyList(),
            ),
        )
        val pairKey = MessageCrypto.conversationKey(peerLegacy, legacySelf.publicKeyJwk)!!
        val old = MessageCrypto.encryptText(pairKey, "before per-device keys")

        assertEquals(
            OpenedMessage.Text("before per-device keys"),
            keyring.open(message(old, senderDeviceId = null)),
            "the legacy row was resolved to this device instead of the peer's",
        )
    }

    @Test
    fun `a phone cannot read a legacy message, and says the true thing about it`() {
        // The ordinary Android case: this app was never the old browser, so it
        // does not hold the key that message was sealed to. "Sent before this
        // device was authorized" is exactly right.
        val keyring = keyring(peerDevices = listOf(peer, peerLegacy))
        val pairKey = MessageCrypto.conversationKey(peerLegacy, laptop.publicKeyJwk)!!
        val old = MessageCrypto.encryptText(pairKey, "before per-device keys")
        assertEquals(OpenedMessage.BeforeThisDevice, keyring.open(message(old, senderDeviceId = null)))
    }

    @Test
    fun `a legacy message with no legacy row at all is still not an error`() {
        val keyring = keyring()
        assertEquals(
            OpenedMessage.BeforeThisDevice,
            keyring.open(message("whatever", senderDeviceId = null)),
        )
    }

    @Test
    fun `a preview opens the same way a message does`() {
        val keyring = keyring()
        val sealed = MessageCrypto.seal(
            peer,
            listOf(DeviceKey(phone.deviceId, phone.publicKeyJwk)),
            "শেষ বার্তা",
        )!!
        val conversation = ConversationDto(
            id = "c1", name = "আরিয়ান", initials = "আ", color = "#1e7864", image = null,
            profileHref = null, badgeSlug = null, otherUserId = "u2", online = false,
            lastSeenAt = null, lastMessageAt = "2026-09-09T12:00:00Z", preview = "",
            unread = true, isRequest = false, previewEncrypted = true,
            previewCiphertext = sealed.ciphertext,
            previewSenderDeviceId = peer.deviceId,
            previewWrappedKey = sealed.envelopes.single().wrappedKey,
            muted = false, lastMessageFromMe = false,
        )
        assertEquals(OpenedMessage.Text("শেষ বার্তা"), keyring.openPreview(conversation))
    }

    @Test
    fun `sealing addresses every device exactly once`() {
        val keyring = keyring(peerDevices = listOf(peer, peerLegacy), ownOthers = listOf(laptop))
        val sealed = keyring.seal("hello")!!
        assertEquals(
            listOf("peer-phone", "legacy", "laptop", "phone"),
            sealed.envelopes.map { it.deviceId },
        )
        assertEquals(4, sealed.envelopes.map { it.deviceId }.toSet().size)
    }

    @Test
    fun `the fingerprint changes when the device set does`() {
        // What makes a stale set heal by itself: a sender holding the old one
        // keeps writing messages the other person's new phone cannot open.
        val before = keyring().fingerprint
        val after = keyring(peerDevices = listOf(peer, peerLegacy)).fingerprint
        assertTrue(before != after)
        assertEquals(before, keyring().fingerprint)
    }

    @Test
    fun `no peer device means there is nobody to encrypt to`() {
        val keyring = keyring(peerDevices = emptyList())
        assertTrue(!keyring.hasPeerDevice)
        // It can still seal — to itself — but the caller must not read that as
        // permission to send: the message would reach nobody.
        assertIs<OpenedMessage>(keyring.open(message("x", senderDeviceId = "nobody")))
    }
}
