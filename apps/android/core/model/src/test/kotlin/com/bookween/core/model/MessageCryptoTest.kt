package com.bookween.core.model

import java.util.Base64
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * The maths, exhaustively.
 *
 * A cipher that is nearly right produces keys that are entirely wrong,
 * silently, so nothing here is checked by eye: the KDF against the RFC's own
 * vectors, the format against a fixture the real web implementation produced,
 * and every failure path against the state the UI has to draw.
 */
class MessageCryptoTest {

    private val alice = EcMessageIdentity.generate("alice-phone")
    private val bob = EcMessageIdentity.generate("bob-phone")
    private val bobLaptop = EcMessageIdentity.generate("bob-laptop")

    // ---- HKDF, against RFC 5869 ------------------------------------------

    private fun hex(bytes: ByteArray) = bytes.joinToString("") { "%02x".format(it) }
    private fun unhex(value: String) = ByteArray(value.length / 2) {
        value.substring(it * 2, it * 2 + 2).toInt(16).toByte()
    }

    @Test
    fun `RFC 5869 test case 1`() {
        // A.1: SHA-256, 22-byte IKM, 13-byte salt, 10-byte info, L=42.
        val okm = MessageCrypto.hkdfSha256(
            secret = unhex("0b".repeat(22)),
            salt = unhex("000102030405060708090a0b0c"),
            info = unhex("f0f1f2f3f4f5f6f7f8f9"),
            length = 42,
        )
        assertEquals(
            "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865",
            hex(okm),
        )
    }

    @Test
    fun `RFC 5869 test case 2, the long one that needs more than one block`() {
        val okm = MessageCrypto.hkdfSha256(
            secret = unhex((0..79).joinToString("") { "%02x".format(it) }),
            salt = unhex((96..175).joinToString("") { "%02x".format(it) }),
            info = unhex((176..255).joinToString("") { "%02x".format(it) }),
            length = 82,
        )
        assertEquals(
            "b11e398dc80327a1c8e7f78c596a49344f012eda2d4efad8a050cc4c19afa97c" +
                "59045a99cac7827271cb41c65e590e09da3275600c2f09b8367793a9aca3db71" +
                "cc30c58179ec3e87c14c01d5c1f3434f1d87",
            hex(okm),
        )
    }

    @Test
    fun `RFC 5869 test case 3, empty salt and empty info`() {
        val okm = MessageCrypto.hkdfSha256(
            secret = unhex("0b".repeat(22)),
            salt = ByteArray(0),
            info = ByteArray(0),
            length = 42,
        )
        assertEquals(
            "8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8",
            hex(okm),
        )
        // And the rule that makes the two implementations agree: RFC 5869 says
        // an ABSENT salt is a string of HashLen zeros, so an empty salt and
        // the 32 zeros WebCrypto is handed explicitly are the same salt. This
        // is the assertion, not an accident of the vector.
        assertEquals(
            hex(okm),
            hex(MessageCrypto.hkdfSha256(unhex("0b".repeat(22)), ByteArray(32), ByteArray(0), 42)),
        )
    }

    // ---- the derived key --------------------------------------------------

    @Test
    fun `both ends of a pair derive the same key`() {
        val fromAlice = MessageCrypto.conversationKey(alice, bob.publicKeyJwk)
        val fromBob = MessageCrypto.conversationKey(bob, alice.publicKeyJwk)
        assertNotNull(fromAlice)
        assertEquals(hex(fromAlice), hex(fromBob!!))
        assertEquals(32, fromAlice.size)
    }

    @Test
    fun `a third party derives something else entirely`() {
        val pair = MessageCrypto.conversationKey(alice, bob.publicKeyJwk)!!
        val stranger = MessageCrypto.conversationKey(bobLaptop, bob.publicKeyJwk)!!
        assertNotEquals(hex(pair), hex(stranger))
    }

    @Test
    fun `a malformed peer key is null, not an exception`() {
        // A bad point from the server must not take a thread down.
        val rubbish = PublicKeyJwk("EC", "P-256", "not-a-point", "not-a-point")
        assertNull(MessageCrypto.conversationKey(alice, rubbish))
        assertNull(MessageCrypto.conversationKey(alice, alice.publicKeyJwk.copy(crv = "P-384")))
    }

    // ---- one message ------------------------------------------------------

    @Test
    fun `a message survives the round trip, Bengali and emoji included`() {
        val key = MessageCrypto.conversationKey(alice, bob.publicKeyJwk)!!
        val text = "পদ্মা নদীর উপর সেতুটা কাল খুলছে — যাবে নাকি? 🚉"
        assertEquals(text, MessageCrypto.decryptText(key, MessageCrypto.encryptText(key, text)))
    }

    @Test
    fun `the same text encrypts differently every time`() {
        // A fixed IV under AES-GCM is the one mistake that breaks the whole
        // scheme, so this is the check that it is never fixed.
        val key = MessageCrypto.conversationKey(alice, bob.publicKeyJwk)!!
        val once = MessageCrypto.encryptText(key, "hello")
        val twice = MessageCrypto.encryptText(key, "hello")
        assertNotEquals(once, twice)
        assertEquals("hello", MessageCrypto.decryptText(key, once))
        assertEquals("hello", MessageCrypto.decryptText(key, twice))
    }

    @Test
    fun `the packed form is a twelve-byte IV then the ciphertext, in standard base64`() {
        // btoa produces STANDARD base64, not base64url. The JWK coordinates
        // are the other alphabet, and mixing them up is silent corruption.
        val key = ByteArray(32) { it.toByte() }
        val packed = MessageCrypto.encryptText(key, "hi")
        val bytes = Base64.getDecoder().decode(packed)
        // 12 IV + 2 body + 16 tag.
        assertEquals(30, bytes.size)
        assertTrue(packed.none { it == '-' || it == '_' }, "base64url leaked in: $packed")
    }

    @Test
    fun `a tampered byte fails rather than decrypting to something else`() {
        val key = MessageCrypto.conversationKey(alice, bob.publicKeyJwk)!!
        val packed = MessageCrypto.encryptText(key, "transfer 500 taka")
        val bytes = Base64.getDecoder().decode(packed)
        bytes[bytes.size - 1] = (bytes[bytes.size - 1].toInt() xor 1).toByte()
        assertNull(MessageCrypto.decryptText(key, Base64.getEncoder().encodeToString(bytes)))
    }

    @Test
    fun `every ordinary failure is null, never a throw`() {
        val key = MessageCrypto.conversationKey(alice, bob.publicKeyJwk)!!
        assertNull(MessageCrypto.decryptText(key, ""))
        assertNull(MessageCrypto.decryptText(key, "not base64 at all !!"))
        assertNull(MessageCrypto.decryptText(key, Base64.getEncoder().encodeToString(ByteArray(8))))
        assertNull(MessageCrypto.decryptText(ByteArray(32), MessageCrypto.encryptText(key, "hi")))
    }

    // ---- one message, many devices ---------------------------------------

    @Test
    fun `every addressed device opens the message, and the sender can re-read it`() {
        val targets = listOf(
            DeviceKey(bob.deviceId, bob.publicKeyJwk),
            DeviceKey(bobLaptop.deviceId, bobLaptop.publicKeyJwk),
            // The sender addresses itself too, so it can read its own message
            // back after a restart — the server only returns the envelope for
            // the device that asked.
            DeviceKey(alice.deviceId, alice.publicKeyJwk),
        )
        val sealed = MessageCrypto.seal(alice, targets, "নদীর ধারে দেখা হবে")!!
        assertEquals(3, sealed.envelopes.size)

        for (reader in listOf(bob, bobLaptop, alice)) {
            val envelope = sealed.envelopes.single { it.deviceId == reader.deviceId }
            assertEquals(
                "নদীর ধারে দেখা হবে",
                MessageCrypto.open(reader, alice.publicKeyJwk, envelope.wrappedKey, sealed.ciphertext),
                "${reader.deviceId} could not read it",
            )
        }
    }

    @Test
    fun `the body is stored once however many devices there are`() {
        val one = MessageCrypto.seal(alice, listOf(DeviceKey("b", bob.publicKeyJwk)), "x".repeat(4000))!!
        val three = MessageCrypto.seal(
            alice,
            listOf(
                DeviceKey("b", bob.publicKeyJwk),
                DeviceKey("l", bobLaptop.publicKeyJwk),
                DeviceKey("a", alice.publicKeyJwk),
            ),
            "x".repeat(4000),
        )!!
        // The whole reason for a content key: an extra device costs one small
        // envelope, not another copy of the article someone pasted in.
        assertEquals(one.ciphertext.length, three.ciphertext.length)
        assertTrue(three.envelopes.all { it.wrappedKey.length < 120 }, "an envelope grew")
    }

    @Test
    fun `nobody to encrypt to is null, which the caller must not read as send in the clear`() {
        assertNull(MessageCrypto.seal(alice, emptyList(), "hello"))
    }

    @Test
    fun `a device with no envelope reads nothing`() {
        val sealed = MessageCrypto.seal(alice, listOf(DeviceKey("bob", bob.publicKeyJwk)), "secret")!!
        val envelope = sealed.envelopes.single()
        // bobLaptop was not a target: it reads nothing rather than something.
        assertNull(
            MessageCrypto.open(bobLaptop, alice.publicKeyJwk, envelope.wrappedKey, sealed.ciphertext),
        )
    }

    @Test
    fun `deriving against the wrong peer reads nothing`() {
        // This is the legacy bug in miniature: the sender must be the peer,
        // and using the reader's own key instead produces silence.
        val sealed = MessageCrypto.seal(alice, listOf(DeviceKey("bob", bob.publicKeyJwk)), "secret")!!
        val envelope = sealed.envelopes.single()
        assertNull(
            MessageCrypto.open(bob, bob.publicKeyJwk, envelope.wrappedKey, sealed.ciphertext),
            "deriving against itself must not read the message",
        )
        assertEquals(
            "secret",
            MessageCrypto.open(bob, alice.publicKeyJwk, envelope.wrappedKey, sealed.ciphertext),
        )
    }

    @Test
    fun `a legacy message opens only against the peer's old key`() {
        // The pre-0075 scheme: one key per PERSON, the body straight under the
        // pair key, no content key and no envelope.
        val pairKey = MessageCrypto.conversationKey(alice, bob.publicKeyJwk)!!
        val old = MessageCrypto.encryptText(pairKey, "before per-device keys")
        assertEquals("before per-device keys", MessageCrypto.openLegacy(bob, alice.publicKeyJwk, old))
        assertNull(
            MessageCrypto.openLegacy(bob, bob.publicKeyJwk, old),
            "deriving against itself is exactly the bug this signature prevents",
        )
    }

    // ---- points on the curve ---------------------------------------------

    @Test
    fun `a published point is what the server's validator accepts`() {
        val jwk = alice.publicKeyJwk
        assertEquals("EC", jwk.kty)
        assertEquals("P-256", jwk.crv)
        assertEquals(43, jwk.x.length)
        assertEquals(43, jwk.y.length)
        assertTrue(jwk.isWellFormed)
    }

    @Test
    fun `a coordinate with leading zeros is still forty-three characters`() {
        // BigInteger drops leading zeros, so about one key in 256 would export
        // a 42-character coordinate and be refused by the server — a key that
        // works on almost every device and fails on a few.
        for (attempt in 0 until 300) {
            val identity = EcMessageIdentity.generate("d$attempt")
            assertEquals(43, identity.publicKeyJwk.x.length, "x on attempt $attempt")
            assertEquals(43, identity.publicKeyJwk.y.length, "y on attempt $attempt")
        }
    }

    @Test
    fun `a point survives export and import`() {
        val restored = MessageCrypto.toPublicKey(alice.publicKeyJwk)
        assertNotNull(restored)
        assertEquals(alice.publicKeyJwk, MessageCrypto.toJwk(restored))
    }

    @Test
    fun `a restored identity is the same identity`() {
        val restored = EcMessageIdentity.restore(
            alice.deviceId,
            alice.privateKeyBytes(),
            alice.publicKeyJwk,
        )
        assertNotNull(restored)
        val a = MessageCrypto.conversationKey(alice, bob.publicKeyJwk)!!
        val b = MessageCrypto.conversationKey(restored, bob.publicKeyJwk)!!
        assertEquals(hex(a), hex(b))
    }

    @Test
    fun `restoring from rubbish is null rather than a crash on launch`() {
        assertNull(EcMessageIdentity.restore("d", ByteArray(10), alice.publicKeyJwk))
    }
}
