package com.bookween.feature.messages

import com.bookween.core.model.DeviceKey
import com.bookween.core.model.EcMessageIdentity
import com.bookween.core.model.PublicKeyJwk
import com.bookween.core.network.ConversationKeysResult
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertIs
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * The rule the whole surface is arranged around: nothing is ever sent in the
 * clear.
 */
class EncryptionTest {

    private val phone = EcMessageIdentity.generate("phone")
    private val peer = EcMessageIdentity.generate("peer")
    private val source = FakeMessageSource()

    @Test
    fun `a peer with a device is the only state that can send`() = runTest {
        source.keys = ConversationKeysResult.Found(
            keysOf(listOf(DeviceKey(peer.deviceId, peer.publicKeyJwk))),
        )
        val state = resolveEncryption(source, phone, "c1")
        assertIs<EncryptionState.Ready>(state)
        assertTrue(state.canSend)
        assertNotNull(state.keyring)
    }

    @Test
    fun `a peer with no device cannot be written to`() = runTest {
        // The site sends PLAINTEXT here and says so in a line above the thread.
        // This app does not send at all — a message the writer believes is
        // protected must never go out unprotected.
        source.keys = ConversationKeysResult.Found(keysOf(emptyList()))
        val state = resolveEncryption(source, phone, "c1")
        assertEquals(EncryptionState.Waiting, state)
        assertFalse(state.canSend)
        assertNull(state.keyring)
    }

    @Test
    fun `a device with no key of its own cannot send either`() = runTest {
        val state = resolveEncryption(source, identity = null, conversationId = "c1")
        assertEquals(EncryptionState.NoKeyOnThisDevice, state)
        assertFalse(state.canSend)
        // And nothing was even asked for — there is nothing to ask with.
        assertEquals(0, source.published)
    }

    @Test
    fun `keys that cannot be fetched are not the same as having none`() = runTest {
        source.keys = ConversationKeysResult.Offline("no route to host")
        val state = resolveEncryption(source, phone, "c1")
        assertIs<EncryptionState.Unreachable>(state)
        assertFalse(state.canSend)
    }

    @Test
    fun `a conversation that is gone says so`() = runTest {
        source.keys = ConversationKeysResult.NotFound
        assertEquals(EncryptionState.NotFound, resolveEncryption(source, phone, "c1"))
    }

    @Test
    fun `only the ready state can send, across every state there is`() = runTest {
        val states = listOf(
            EncryptionState.Loading,
            EncryptionState.Waiting,
            EncryptionState.NoKeyOnThisDevice,
            EncryptionState.NotFound,
            EncryptionState.Unreachable("x"),
        )
        // Every state but one. If a state is ever added, this fails until
        // somebody decides on purpose whether it may send.
        assertTrue(states.none { it.canSend })
        source.keys = ConversationKeysResult.Found(
            keysOf(listOf(DeviceKey(peer.deviceId, peer.publicKeyJwk))),
        )
        assertTrue(resolveEncryption(source, phone, "c1").canSend)
    }

    @Test
    fun `the line says what is true of each state`() {
        assertNull(EncryptionState.Loading.line())
        assertTrue(
            EncryptionState.Waiting.line()!!.contains("You can write to them once they do"),
            "the waiting line must not imply a message goes out unencrypted",
        )
        assertTrue(
            EncryptionState.NoKeyOnThisDevice.line()!!.contains("Nothing is sent unencrypted"),
        )
    }

    @Test
    fun `a ready conversation produces a sealed message and nothing else`() = runTest {
        source.keys = ConversationKeysResult.Found(
            keysOf(listOf(DeviceKey(peer.deviceId, peer.publicKeyJwk))),
        )
        val outgoing = prepareOutgoing(resolveEncryption(source, phone, "c1"), "  hello  ")
        assertIs<Outgoing.Encrypted>(outgoing)
        // Trimmed once, here — the ciphertext is base64 and must never be
        // trimmed after sealing, because a trimmed base64 string is a
        // different value.
        assertEquals(
            "hello",
            com.bookween.core.model.MessageCrypto.open(
                peer,
                phone.publicKeyJwk,
                outgoing.sealed.envelopes.single { it.deviceId == peer.deviceId }.wrappedKey,
                outgoing.sealed.ciphertext,
            ),
        )
    }

    @Test
    fun `nothing is produced in any state but ready`() {
        for (state in listOf(
            EncryptionState.Loading,
            EncryptionState.Waiting,
            EncryptionState.NoKeyOnThisDevice,
            EncryptionState.NotFound,
            EncryptionState.Unreachable("x"),
        )) {
            assertEquals(Outgoing.NotReady, prepareOutgoing(state, "hello"), "$state")
        }
    }

    @Test
    fun `a peer key that will not import refuses the send rather than sending anyway`() = runTest {
        // Reachable: the server can hand back a device row whose stored point
        // is malformed, and nothing between here and there validates it. The
        // conversation still reads as ready — there IS a peer device — so the
        // failure has to be caught at the moment of sealing, and it has to be
        // told apart from "the keys are not ready yet", because the two ask
        // the reader for different things.
        source.keys = ConversationKeysResult.Found(
            keysOf(listOf(DeviceKey("broken", PublicKeyJwk("EC", "P-256", "not-a-point", "nope")))),
        )
        val state = resolveEncryption(source, phone, "c1")
        assertTrue(state.canSend, "a peer device exists, so the thread is open")
        assertEquals(Outgoing.CouldNotEncrypt, prepareOutgoing(state, "hello"))
    }

    @Test
    fun `an empty message is not a send`() = runTest {
        source.keys = ConversationKeysResult.Found(
            keysOf(listOf(DeviceKey(peer.deviceId, peer.publicKeyJwk))),
        )
        val ready = resolveEncryption(source, phone, "c1")
        assertEquals(Outgoing.Empty, prepareOutgoing(ready, "   "))
        assertEquals(Outgoing.Empty, prepareOutgoing(ready, ""))
    }

    @Test
    fun `the ready line is the site's own sentence`() = runTest {
        source.keys = ConversationKeysResult.Found(
            keysOf(listOf(DeviceKey(peer.deviceId, peer.publicKeyJwk))),
        )
        assertEquals(
            "End-to-end encrypted. Only you and the other person can read these messages — " +
                "Bookween cannot.",
            resolveEncryption(source, phone, "c1").line(),
        )
    }
}
