package com.bookween.core.model

import java.math.BigInteger
import java.security.AlgorithmParameters
import java.security.KeyFactory
import java.security.MessageDigest
import java.security.PublicKey
import java.security.SecureRandom
import java.security.spec.ECGenParameterSpec
import java.security.spec.ECParameterSpec
import java.security.spec.ECPoint
import java.security.spec.ECPublicKeySpec
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * End-to-end encryption for direct messages, as arithmetic.
 *
 * This is a PORT, and the thing being ported is not a UI: `lib/message-crypto.ts`
 * is a wire format two implementations have to agree on byte for byte, or a
 * message written on a phone is unreadable in a browser and neither side can
 * say why. So every constant here is the web's constant and every encoding is
 * the web's encoding:
 *
 *   - ECDH on P-256 (secp256r1). Not X25519, which is the better curve: it
 *     only reached Chrome in 2025 and is absent from older Android WebViews.
 *   - HKDF-SHA256 with a 32-BYTE ZERO SALT and the info string
 *     `bookween:dm:v1`, output 32 bytes. WebCrypto's HKDF is RFC 5869 and so
 *     is the implementation below; the RFC's own vectors are in the tests
 *     because "it looked right" is not a thing to say about a KDF.
 *   - AES-256-GCM with a random 12-byte IV PREPENDED to the ciphertext, the
 *     whole thing STANDARD base64 (that is what `btoa` produces — not
 *     base64url, which is what the JWK coordinates use).
 *   - JWK coordinates are base64url, unpadded, 43 characters each, which is
 *     what a P-256 coordinate is and what the server's validator demands.
 *
 * What it buys and what it does not, stated as plainly as the web states it:
 * it protects against a stolen database, a leaked backup and anyone with
 * server access. There is NO forward secrecy — one identity key per device,
 * one derived key per pair of devices, no ratchet. And a private key that
 * cannot be exported cannot be backed up, so a device that loses its key
 * loses its history, permanently and by design.
 *
 * Nothing here touches the network or storage. The private key never appears
 * in this file at all: it is reached only through [MessageIdentity.agree], so
 * a key held in the Android Keystore and a key held in a test's memory are the
 * same thing to every function below.
 */

/** The public half, as it travels to the server and back. */
data class PublicKeyJwk(val kty: String, val crv: String, val x: String, val y: String) {
    /** What the server's own validator accepts, checked before we send it. */
    val isWellFormed: Boolean
        get() = kty == "EC" && crv == "P-256" &&
            x.length == 43 && y.length == 43 &&
            x.all { it.isBase64Url() } && y.all { it.isBase64Url() }

    private fun Char.isBase64Url() = this.isLetterOrDigit() && this.code < 128 || this == '-' || this == '_'
}

/** One device that may read a message, and the point to wrap for it. */
data class DeviceKey(val deviceId: String, val publicKeyJwk: PublicKeyJwk)

/** One message, encrypted once and addressed to several devices. */
data class SealedMessage(
    /** The body, encrypted under a content key made for this message alone. */
    val ciphertext: String,
    /** That content key, wrapped once per device that may read it. */
    val envelopes: List<Envelope>,
) {
    data class Envelope(val deviceId: String, val wrappedKey: String)
}

/**
 * This device's identity: who it is, and the one thing only it can do.
 *
 * [agree] is the ECDH, and it is the whole reason this is an interface. On a
 * phone the private key lives in the Android Keystore and the raw bytes never
 * enter the process; in a test it is a key pair in memory. Every function in
 * [MessageCrypto] is written against this, so neither of those is a special
 * case and the maths can be tested without a device.
 *
 * Returns null rather than throwing when the peer's key is malformed — a bad
 * point from the server must not take a thread down.
 */
interface MessageIdentity {
    val deviceId: String
    val publicKeyJwk: PublicKeyJwk

    /** The raw ECDH shared secret with this peer, or null if it cannot be had. */
    fun agree(peer: PublicKeyJwk): ByteArray?
}

object MessageCrypto {

    /** The id 0075 backfilled onto every row that existed before per-device keys. */
    const val LEGACY_DEVICE_ID = "legacy"

    private const val IV_BYTES = 12
    private const val TAG_BITS = 128
    private const val CONTENT_KEY_BYTES = 32
    private val INFO = "bookween:dm:v1".toByteArray(Charsets.UTF_8)

    private val random = SecureRandom()

    // ---- the derived key ---------------------------------------------------

    /**
     * The AES key for talking to one device: ECDH, then HKDF.
     *
     * The shared secret is never used as a key directly, which is the whole
     * point of the HKDF step — an ECDH output is not uniformly distributed and
     * a KDF is what makes it so.
     */
    fun conversationKey(identity: MessageIdentity, peer: PublicKeyJwk): ByteArray? {
        val shared = identity.agree(peer) ?: return null
        return hkdfSha256(shared, ByteArray(32), INFO, 32)
    }

    /**
     * HKDF-SHA256, RFC 5869 §2: extract then expand.
     *
     * Written out rather than borrowed because the JDK has no HKDF before 25
     * and `minSdk` is 26. Twelve lines, and the RFC's own test vectors are in
     * the tests — a KDF that is nearly right produces keys that are entirely
     * wrong, silently.
     */
    fun hkdfSha256(secret: ByteArray, salt: ByteArray, info: ByteArray, length: Int): ByteArray {
        val extract = Mac.getInstance("HmacSHA256").apply {
            // RFC 5869 §2.2: an absent salt IS a string of HashLen zeros, so an
            // empty one becomes 32 zeros here — the same value WebCrypto is
            // handed explicitly, which is why the two sides agree. (Without
            // this, `SecretKeySpec` refuses an empty key and the whole thing
            // throws instead of following the spec.)
            init(SecretKeySpec(if (salt.isEmpty()) ByteArray(32) else salt, "HmacSHA256"))
        }
        val prk = extract.doFinal(secret)

        val expand = Mac.getInstance("HmacSHA256").apply { init(SecretKeySpec(prk, "HmacSHA256")) }
        val out = ByteArray(length)
        var previous = ByteArray(0)
        var filled = 0
        var counter = 1
        while (filled < length) {
            expand.reset()
            expand.update(previous)
            expand.update(info)
            expand.update(counter.toByte())
            previous = expand.doFinal()
            val take = minOf(previous.size, length - filled)
            previous.copyInto(out, filled, 0, take)
            filled += take
            counter++
        }
        return out
    }

    // ---- one message -------------------------------------------------------

    /**
     * Encrypt some bytes under a key.
     *
     * The IV is random per call and is generated HERE rather than passed in:
     * reusing an IV under AES-GCM is the one mistake that breaks the whole
     * scheme, and a parameter is an invitation to make it.
     */
    fun encryptBytes(key: ByteArray, plain: ByteArray): String {
        val iv = ByteArray(IV_BYTES).also { random.nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(TAG_BITS, iv))
        val body = cipher.doFinal(plain)
        return Base64.getEncoder().encodeToString(iv + body)
    }

    /** The inverse. Null on any failure, for the reasons [open] gives. */
    fun decryptBytes(key: ByteArray, packed: String): ByteArray? {
        val bytes = runCatching { Base64.getDecoder().decode(packed) }.getOrNull() ?: return null
        if (bytes.size <= IV_BYTES) return null
        return runCatching {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.DECRYPT_MODE,
                SecretKeySpec(key, "AES"),
                GCMParameterSpec(TAG_BITS, bytes.copyOfRange(0, IV_BYTES)),
            )
            cipher.doFinal(bytes, IV_BYTES, bytes.size - IV_BYTES)
        }.getOrNull()
    }

    fun encryptText(key: ByteArray, text: String): String =
        encryptBytes(key, text.toByteArray(Charsets.UTF_8))

    fun decryptText(key: ByteArray, packed: String): String? =
        decryptBytes(key, packed)?.toString(Charsets.UTF_8)

    // ---- one message, many devices ----------------------------------------

    /**
     * Encrypt one message for every device that may read it.
     *
     * The body is encrypted ONCE, under a content key made for this message;
     * that 32-byte key is then wrapped separately for each device. Encrypting
     * the body per device instead would store a long message three or four
     * times over — the store would grow with the number of devices rather than
     * the number of messages.
     *
     * Null when there is nobody to encrypt to. The caller must read that as
     * "cannot send", never as "send in the clear": a message the writer
     * believes is protected must never go out unprotected.
     */
    fun seal(identity: MessageIdentity, targets: List<DeviceKey>, text: String): SealedMessage? {
        if (targets.isEmpty()) return null
        val contentKey = ByteArray(CONTENT_KEY_BYTES).also { random.nextBytes(it) }
        val ciphertext = encryptText(contentKey, text)
        val envelopes = targets.map { target ->
            val pairKey = conversationKey(identity, target.publicKeyJwk) ?: return null
            SealedMessage.Envelope(target.deviceId, encryptBytes(pairKey, contentKey))
        }
        return SealedMessage(ciphertext, envelopes)
    }

    /**
     * Open one message on this device.
     *
     * [peer] is the other end of the pair that wrapped this envelope: the
     * SENDER's device key when reading someone else's message, and the device
     * the envelope was addressed to when re-reading one's own. The caller knows
     * which, because it knows whether it sent the message.
     *
     * Null for every ordinary failure — an envelope wrapped for a device this
     * install no longer is, a message from before this device existed, a
     * corrupted row. Each is a state the thread has to draw, not an error.
     */
    fun open(
        identity: MessageIdentity,
        peer: PublicKeyJwk,
        wrappedKey: String,
        ciphertext: String,
    ): String? {
        val pairKey = conversationKey(identity, peer) ?: return null
        val contentKey = decryptBytes(pairKey, wrappedKey) ?: return null
        // Sixteen bytes would import cleanly as AES-128 and fail one step
        // later, so the outcome is the same either way; the check is here so
        // the intent is written down.
        if (contentKey.size != CONTENT_KEY_BYTES) return null
        return decryptText(contentKey, ciphertext)
    }

    /**
     * Open a message from before per-device keys existed.
     *
     * The old scheme had one key per PERSON: the body was encrypted directly
     * under ECDH(sender, recipient) with no content key and no envelope. So
     * this only works for the device that actually holds that old private key
     * — which on a phone is never, because this app was not that browser.
     *
     * It is here rather than absent because the caller has to be able to tell
     * "not for me" from "broken", and because getting the PEER right is the
     * bug this exists to avoid: the web builds one map of every device by id
     * with SELF LAST, so a browser whose own id is `legacy` looks itself up,
     * derives against its own key and cannot read a single pre-0075 message.
     * The peer is a parameter here so that mistake has nowhere to hide.
     */
    fun openLegacy(identity: MessageIdentity, peer: PublicKeyJwk, ciphertext: String): String? {
        val pairKey = conversationKey(identity, peer) ?: return null
        return decryptText(pairKey, ciphertext)
    }

    // ---- points on the curve ----------------------------------------------

    /** A public key as the server stores it. */
    fun toJwk(publicKey: PublicKey): PublicKeyJwk? {
        val point = (publicKey as? java.security.interfaces.ECPublicKey)?.w ?: return null
        return PublicKeyJwk(
            kty = "EC",
            crv = "P-256",
            x = coordinate(point.affineX),
            y = coordinate(point.affineY),
        )
    }

    /** The inverse: a JWK back into a key this JDK can do ECDH against. */
    fun toPublicKey(jwk: PublicKeyJwk): PublicKey? = runCatching {
        if (jwk.crv != "P-256" || jwk.kty != "EC") return null
        val point = ECPoint(unsignedInt(jwk.x), unsignedInt(jwk.y))
        KeyFactory.getInstance("EC").generatePublic(ECPublicKeySpec(point, p256()))
    }.getOrNull()

    /** secp256r1's parameters, from the JDK rather than typed out. */
    fun p256(): ECParameterSpec = AlgorithmParameters.getInstance("EC").run {
        init(ECGenParameterSpec("secp256r1"))
        getParameterSpec(ECParameterSpec::class.java)
    }

    /**
     * One coordinate, base64url and unpadded, left-padded to 32 bytes.
     *
     * The padding is not cosmetic: `BigInteger.toByteArray` drops leading
     * zeros, so roughly one key in 256 would produce a 42-character coordinate
     * and be refused by the server's `length === 43` check — a key that works
     * on almost every device and fails on a few is the worst kind.
     */
    private fun coordinate(value: BigInteger): String {
        val raw = value.toByteArray()
        val fixed = ByteArray(32)
        when {
            raw.size == 32 -> raw.copyInto(fixed)
            // A leading zero byte BigInteger adds to keep the number positive.
            raw.size > 32 -> raw.copyInto(fixed, 0, raw.size - 32, raw.size)
            else -> raw.copyInto(fixed, 32 - raw.size)
        }
        return Base64.getUrlEncoder().withoutPadding().encodeToString(fixed)
    }

    private fun unsignedInt(base64Url: String): BigInteger =
        BigInteger(1, Base64.getUrlDecoder().decode(base64Url))

    /** SHA-256 of a public point, for a fingerprint a person could read out. */
    fun fingerprint(jwk: PublicKeyJwk): String {
        val digest = MessageDigest.getInstance("SHA-256")
            .digest((jwk.x + jwk.y).toByteArray(Charsets.UTF_8))
        return digest.take(8).joinToString("") { "%02x".format(it) }
    }
}
