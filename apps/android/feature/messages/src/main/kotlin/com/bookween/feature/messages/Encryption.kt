package com.bookween.feature.messages

import com.bookween.core.model.MessageIdentity
import com.bookween.core.network.ConversationKeyring
import com.bookween.core.network.ConversationKeysResult
import com.bookween.core.network.MessageSource

/**
 * Where a conversation stands, so the screen can tell the truth about it
 * rather than drawing a padlock that means nothing.
 *
 * There is no state in which this app sends in the clear, and that is the one
 * deliberate difference from the site. The web, finding that the other person
 * has never opened Bookween since encryption was turned on, sends plaintext
 * and says so in a line above the thread. This does not: a message the writer
 * believes is protected must never go out unprotected, and on a phone the
 * padlock in the reader's head is the one that counts. The composer is
 * disabled and the reason is written where the composer was.
 *
 * The cost is stated rather than hidden: you cannot open a conversation with
 * someone who has not used Bookween since encryption existed until they do.
 * They are, in practice, one visit away.
 */
sealed interface EncryptionState {
    /** Still finding the keys. The composer is not usable yet either. */
    data object Loading : EncryptionState

    /** Every device that may read is known. This is the only state that sends. */
    data class Ready(val ring: ConversationKeyring) : EncryptionState

    /** The other person has no device. Nothing to encrypt to, so nothing is sent. */
    data object Waiting : EncryptionState

    /** This device cannot do it at all — no Keystore, or the key would not load. */
    data object NoKeyOnThisDevice : EncryptionState

    /** The conversation is gone, or this reader is not in it. */
    data object NotFound : EncryptionState

    /** The keys could not be fetched. Not the same as having none. */
    data class Unreachable(val reason: String) : EncryptionState

    val canSend: Boolean get() = this is Ready
    val keyring: ConversationKeyring? get() = (this as? Ready)?.ring
}

/** The line above the thread, in the reader's words. */
fun EncryptionState.line(): String? = when (this) {
    // Nothing is said while it is being worked out — a padlock that appears
    // and then changes its mind says less than silence.
    EncryptionState.Loading -> null
    is EncryptionState.Ready ->
        "End-to-end encrypted. Only you and the other person can read these messages — " +
            "Bookween cannot."
    // The site's own sentence, with what THIS app does about it. The web
    // sends in the clear here and says so; this one does not send at all, and
    // a reader is owed the difference.
    EncryptionState.Waiting ->
        "Not encrypted yet: the other person hasn't opened Bookween since encryption was " +
            "turned on. You can write to them once they do."
    EncryptionState.NoKeyOnThisDevice ->
        "This device can't set up encryption, so it can't send messages. Nothing is sent " +
            "unencrypted."
    EncryptionState.NotFound -> "This conversation is no longer available."
    is EncryptionState.Unreachable ->
        "Can't reach the encryption keys right now, so nothing can be sent yet."
}

/**
 * How often to re-ask for the other side's devices.
 *
 * While there are none, often: they may be opening Bookween right now.
 * Once there is one, rarely — but not never. The SET changes whenever either
 * person adds a device, and a sender holding the old set keeps writing
 * messages the new phone cannot open, with neither side able to tell why.
 */
const val KEY_RECHECK_WAITING_MILLIS = 10_000L
const val KEY_RECHECK_READY_MILLIS = 60_000L

/**
 * One round of key resolution.
 *
 * Pure enough to test: it takes the identity and the source and returns the
 * state, with no timers and no Compose. The screen owns the loop.
 */
suspend fun resolveEncryption(
    source: MessageSource,
    identity: MessageIdentity?,
    conversationId: String,
): EncryptionState {
    if (identity == null) return EncryptionState.NoKeyOnThisDevice
    return when (val keys = source.conversationKeys(conversationId, identity.deviceId)) {
        is ConversationKeysResult.Found -> {
            val keyring = ConversationKeyring(identity, keys.keys)
            // No peer device is a real answer, not a miss: they are in the
            // conversation and have simply not opened Bookween since
            // encryption existed.
            if (keyring.hasPeerDevice) EncryptionState.Ready(keyring) else EncryptionState.Waiting
        }
        ConversationKeysResult.NotFound -> EncryptionState.NotFound
        ConversationKeysResult.NotAuthenticated -> EncryptionState.Unreachable("signed out")
        is ConversationKeysResult.Offline -> EncryptionState.Unreachable(keys.cause)
        is ConversationKeysResult.Failed -> EncryptionState.Unreachable(keys.reason)
    }
}

/**
 * What a press of Send produces.
 *
 * There is no plaintext case in this type, and that is the point: the rule
 * "never send in the clear" is a property of the RETURN TYPE rather than of a
 * branch somebody has to remember not to write. A caller cannot spell the
 * mistake.
 */
sealed interface Outgoing {
    data class Encrypted(val sealed: com.bookween.core.model.SealedMessage) : Outgoing

    /** Nothing to send. */
    data object Empty : Outgoing

    /** The keys are not ready. The composer is not even drawn in this state. */
    data object NotReady : Outgoing

    /**
     * Ready, and sealing failed anyway.
     *
     * The send is ABANDONED. A message the writer believes is protected must
     * never go out unprotected, so this is a reason not to send rather than a
     * reason to send differently.
     */
    data object CouldNotEncrypt : Outgoing
}

/** The whole of the send decision, in one place that can be tested. */
fun prepareOutgoing(encryption: EncryptionState, text: String): Outgoing {
    val trimmed = text.trim()
    if (trimmed.isEmpty()) return Outgoing.Empty
    val keyring = encryption.keyring ?: return Outgoing.NotReady
    return keyring.seal(trimmed)?.let { Outgoing.Encrypted(it) } ?: Outgoing.CouldNotEncrypt
}
