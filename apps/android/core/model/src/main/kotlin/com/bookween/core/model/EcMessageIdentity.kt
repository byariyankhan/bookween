package com.bookween.core.model

import java.security.KeyFactory
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.PrivateKey
import java.security.PublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.PKCS8EncodedKeySpec
import javax.crypto.KeyAgreement

/**
 * A [MessageIdentity] over an ordinary JDK key pair.
 *
 * Two callers, and they are not the same thing:
 *
 *  - The TESTS, which need a private key they can hold in memory so the whole
 *    scheme is provable without a device.
 *  - Android BELOW API 31, where the Keystore cannot do ECDH at all —
 *    `PURPOSE_AGREE_KEY` arrived in 31 and `minSdk` here is 26. There the key
 *    pair is generated in process and its PKCS#8 bytes are sealed by a
 *    Keystore AES key at rest, so the private key exists in memory only while
 *    the app is running and never in the clear on disk.
 *
 * On API 31 and up the key never enters the process at all; that identity
 * lives in `:core:session` because it needs the platform.
 */
class EcMessageIdentity(
    override val deviceId: String,
    private val privateKey: PrivateKey,
    publicKey: PublicKey,
) : MessageIdentity {

    override val publicKeyJwk: PublicKeyJwk =
        MessageCrypto.toJwk(publicKey) ?: error("not a P-256 public key")

    override fun agree(peer: PublicKeyJwk): ByteArray? = runCatching {
        val theirs = MessageCrypto.toPublicKey(peer) ?: return null
        KeyAgreement.getInstance("ECDH").run {
            init(privateKey)
            doPhase(theirs, true)
            generateSecret()
        }
    }.getOrNull()

    /**
     * The private key's PKCS#8 bytes, for sealing at rest.
     *
     * Only ever called by the store that immediately encrypts the result under
     * a Keystore key. A key held by the Keystore itself has no such method,
     * which is the difference between the two paths.
     */
    fun privateKeyBytes(): ByteArray = privateKey.encoded

    companion object {
        /** A new P-256 pair. */
        fun generate(deviceId: String): EcMessageIdentity {
            val generator = KeyPairGenerator.getInstance("EC")
            generator.initialize(ECGenParameterSpec("secp256r1"))
            val pair: KeyPair = generator.generateKeyPair()
            return EcMessageIdentity(deviceId, pair.private, pair.public)
        }

        /** A pair restored from sealed PKCS#8 bytes and its published point. */
        fun restore(deviceId: String, pkcs8: ByteArray, jwk: PublicKeyJwk): EcMessageIdentity? =
            runCatching {
                val privateKey = KeyFactory.getInstance("EC")
                    .generatePrivate(PKCS8EncodedKeySpec(pkcs8))
                val publicKey = MessageCrypto.toPublicKey(jwk) ?: return null
                EcMessageIdentity(deviceId, privateKey, publicKey)
            }.getOrNull()
    }
}
