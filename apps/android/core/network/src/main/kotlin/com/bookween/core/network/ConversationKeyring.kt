package com.bookween.core.network

import com.bookween.core.model.ChatMessageDto
import com.bookween.core.model.ConversationDto
import com.bookween.core.model.ConversationKeysDto
import com.bookween.core.model.DeviceKey
import com.bookween.core.model.MessageCrypto
import com.bookween.core.model.MessageIdentity
import com.bookween.core.model.SealedMessage

/**
 * What happened when a message was opened.
 *
 * FOUR outcomes, and three of them are ordinary states the thread has to draw.
 * Collapsing them is not a simplification: "sent before this device was
 * authorized" and "this message can't be opened on this device" are different
 * sentences, and telling a reader the second when the first is true tells them
 * their history is gone when it is not.
 */
sealed interface OpenedMessage {
    /** Decrypted here, on this device, by this device's own key. */
    data class Text(val value: String) : OpenedMessage

    /** Never encrypted — written before encryption existed. Readable, and honestly so. */
    data class Plaintext(val value: String) : OpenedMessage

    /**
     * Encrypted, and no envelope was addressed to this device.
     *
     * Bookween's forward-only rule doing its job: a device reads from the
     * moment it is authorized and never backward, so adding a phone opens a
     * window rather than handing over everything ever said. Not an error, and
     * it must not be drawn as one — no red, no warning icon, no "failed".
     */
    data object BeforeThisDevice : OpenedMessage

    /**
     * There WAS an envelope for this device and it did not open.
     *
     * A different thing entirely: this device lost the key it was sealed to.
     */
    data object Unopenable : OpenedMessage
}

/**
 * The device keys for one conversation, and the two operations that use them.
 *
 * Built once per set of devices. The peer's list is kept SEPARATE from the
 * lookup by id, and that is the bug this shape exists to prevent: the web
 * builds one map of every device with itself last, a Map takes the last write,
 * and every browser that predates per-device keys adopted the id `legacy` for
 * itself — so those browsers looked themselves up, derived against their own
 * key, and could not read one of their own pre-0075 messages. Here the peer is
 * a separate list and the legacy lookup can only see it.
 */
class ConversationKeyring(
    private val identity: MessageIdentity,
    keys: ConversationKeysDto,
) {
    /** The peer's devices. Only these can be the other end of a legacy pair. */
    val peerDevices: List<DeviceKey> = keys.peerDevices

    /**
     * Everyone who gets an envelope: the peer's devices, this reader's other
     * devices, and THIS one.
     *
     * Including itself costs one small envelope per message and buys a read
     * path with no special case — every reader, the sender included, opens the
     * envelope addressed to itself by deriving against the sending device.
     * Without it a sender cannot read its own messages back after a restart,
     * because the server only returns the envelope for the device that asked.
     */
    val targets: List<DeviceKey> =
        keys.peerDevices + keys.ownOtherDevices +
            DeviceKey(identity.deviceId, identity.publicKeyJwk)

    private val byId: Map<String, DeviceKey> = targets.associateBy { it.deviceId }

    /** Whether there is anyone to encrypt to at all. */
    val hasPeerDevice: Boolean = keys.peerDevices.isNotEmpty()

    /**
     * The set this keyring was built from.
     *
     * Compared on every re-check so the work is only redone when the devices
     * have actually changed — and so it IS redone when they have. A sender
     * holding a stale set keeps writing messages the other person's new phone
     * cannot open, with neither side able to tell why.
     */
    val fingerprint: String = targets
        .map { "${it.deviceId}:${it.publicKeyJwk.x}.${it.publicKeyJwk.y}" }
        .sorted()
        .joinToString("|")

    /**
     * Encrypt one message for every device that may read it.
     *
     * Null means "could not", and the caller must treat that as a reason NOT
     * to send rather than a reason to send in the clear.
     */
    fun seal(text: String): SealedMessage? = MessageCrypto.seal(identity, targets, text)

    /** Open one message that arrived in a thread. */
    fun open(message: ChatMessageDto): OpenedMessage = open(
        encrypted = message.encrypted,
        text = message.text,
        senderDeviceId = message.senderDeviceId,
        wrappedKey = message.wrappedKey,
    )

    /** Open a conversation-list preview, which carries the same four fields. */
    fun openPreview(conversation: ConversationDto): OpenedMessage = open(
        encrypted = conversation.previewEncrypted,
        text = conversation.previewCiphertext.orEmpty(),
        senderDeviceId = conversation.previewSenderDeviceId,
        wrappedKey = conversation.previewWrappedKey,
    )

    private fun open(
        encrypted: Boolean,
        text: String,
        senderDeviceId: String?,
        wrappedKey: String?,
    ): OpenedMessage {
        if (!encrypted) return OpenedMessage.Plaintext(text)

        if (senderDeviceId == null) {
            // Pre-0075: one key per PERSON, the body straight under the pair
            // key. Only the device holding that old private key can open it,
            // which a phone never is — this app was not that browser. So the
            // attempt is made against the PEER's legacy row and its failure is
            // reported as what it is: a message from before this device.
            val legacy = peerDevices.firstOrNull { it.deviceId == MessageCrypto.LEGACY_DEVICE_ID }
                ?: return OpenedMessage.BeforeThisDevice
            return MessageCrypto.openLegacy(identity, legacy.publicKeyJwk, text)
                ?.let { OpenedMessage.Text(it) }
                ?: OpenedMessage.BeforeThisDevice
        }

        // Encrypted, sealed by a known device, and nothing addressed to us.
        if (wrappedKey == null) return OpenedMessage.BeforeThisDevice

        // The other end of the pair that wrapped OUR envelope is the SENDING
        // device — including when this device sent it, because it is in its
        // own target list and wrapped an envelope for itself with
        // ECDH(own, own). That is deliberate: it is what lets a sender read
        // its own messages back after a restart, since the server only returns
        // the envelope addressed to the device that asked.
        val sender = byId[senderDeviceId] ?: return OpenedMessage.Unopenable
        return MessageCrypto.open(identity, sender.publicKeyJwk, wrappedKey, text)
            ?.let { OpenedMessage.Text(it) }
            ?: OpenedMessage.Unopenable
    }
}
