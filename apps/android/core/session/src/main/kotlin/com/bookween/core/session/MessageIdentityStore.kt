package com.bookween.core.session

import android.content.SharedPreferences
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.bookween.core.model.EcMessageIdentity
import com.bookween.core.model.MessageCrypto
import com.bookween.core.model.MessageIdentity
import com.bookween.core.model.PublicKeyJwk
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.spec.ECGenParameterSpec
import java.util.UUID
import javax.crypto.KeyAgreement

/**
 * This device's message identity: one key pair and one device id, per USER.
 *
 * Per user is the load-bearing word. `lib/message-key-store.ts` keys its
 * record by user id "so two accounts used in one browser never inherit each
 * other's key — which would silently make one person's history readable to the
 * other on a shared computer". A phone is more shared than a browser, not less.
 *
 * And per user rather than per INSTALL, which is the trap the critic named:
 * the server caps a person at ten devices and evicts the least recently seen
 * on every publish, so an id minted afresh on each install or clear-data would
 * spend that budget retiring the reader's real phone and laptop. The id is
 * minted once, stored beside the key, and the two can only be lost together.
 *
 * TWO ways to hold the private half, chosen by what the platform can do:
 *
 *  - API 31 and up: an EC key generated INSIDE the Android Keystore with
 *    `PURPOSE_AGREE_KEY`. The raw bytes never enter this process at all, so
 *    even a compromised app cannot copy the key off the phone — it can only
 *    ask the Keystore to compute an agreement while it is running.
 *  - API 26 to 30: `PURPOSE_AGREE_KEY` does not exist, so ECDH in the
 *    Keystore is impossible. The pair is generated here and its PKCS#8 bytes
 *    are sealed under a Keystore AES key at rest, exactly as the session token
 *    is. The key is in memory while the app runs and never in the clear on
 *    disk.
 *
 * Both are stronger than the web's IndexedDB record against the threats this
 * scheme names. Neither is recoverable: a reinstall, a clear-data or a factory
 * reset loses the key and every message sealed to it, permanently and by
 * design — a server that could restore it could read the messages.
 *
 * NOT UNIT TESTED, for the reason [KeystoreCipher] gives: Robolectric has no
 * AndroidKeyStore provider, so every path here throws off a device. What IS
 * tested is the whole of the crypto it hands to ([MessageCrypto], against the
 * web's own output) and the storage decisions around it — see
 * MessageIdentityStoreTest, which drives the same logic through a fake.
 */
interface MessageIdentities {
    /** The identity for this user, made once and then returned. Null if the device cannot. */
    fun identity(userId: String): MessageIdentity?
}

class KeystoreMessageIdentities(
    private val prefs: SharedPreferences,
    private val cipher: TokenCipher = KeystoreCipher(alias = SEAL_ALIAS),
    /** Overridable so a test can drive the pre-31 branch on a modern JVM. */
    private val canAgreeInKeystore: Boolean = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S,
) : MessageIdentities {

    override fun identity(userId: String): MessageIdentity? = runCatching {
        val deviceId = deviceId(userId)
        if (canAgreeInKeystore) keystoreIdentity(userId, deviceId) else sealedIdentity(userId, deviceId)
    }.getOrNull()

    /**
     * The device id, minted once and kept for as long as the app is installed.
     *
     * Written BEFORE the key, deliberately. If the process dies between the
     * two, the next launch reuses this id and mints a key against it — one
     * wasted row in a ten-row budget. The other order loses the id for a key
     * that already exists, which is a device that can never be recognised
     * again.
     */
    private fun deviceId(userId: String): String {
        val key = "$DEVICE_PREFIX$userId"
        prefs.getString(key, null)?.let { return it }
        // Opaque and random, never derived from anything about the phone: an
        // id built from the hardware would be a fingerprint we have no use for.
        val minted = UUID.randomUUID().toString()
        prefs.edit().putString(key, minted).commit()
        return minted
    }

    // ---- API 31+: the key never enters this process -------------------------

    private fun keystoreIdentity(userId: String, deviceId: String): MessageIdentity? {
        val alias = "$KEY_PREFIX$userId"
        val store = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = store.getEntry(alias, null) as? KeyStore.PrivateKeyEntry
        val entry = existing ?: run {
            val generator = KeyPairGenerator.getInstance(
                KeyProperties.KEY_ALGORITHM_EC,
                ANDROID_KEYSTORE,
            )
            generator.initialize(
                KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_AGREE_KEY)
                    .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
                    // No user authentication: the reader is not asked to unlock
                    // anything to open the app, and a lock-screen prompt before
                    // a thread can be read is not the product.
                    .setUserAuthenticationRequired(false)
                    .build(),
            )
            generator.generateKeyPair()
            store.getEntry(alias, null) as? KeyStore.PrivateKeyEntry
        } ?: return null

        val jwk = MessageCrypto.toJwk(entry.certificate.publicKey) ?: return null
        return KeystoreHeldIdentity(deviceId, jwk, entry)
    }

    /** ECDH performed by the Keystore. The private key is a handle, not bytes. */
    private class KeystoreHeldIdentity(
        override val deviceId: String,
        override val publicKeyJwk: PublicKeyJwk,
        private val entry: KeyStore.PrivateKeyEntry,
    ) : MessageIdentity {
        override fun agree(peer: PublicKeyJwk): ByteArray? = runCatching {
            val theirs = MessageCrypto.toPublicKey(peer) ?: return null
            // The AndroidKeyStore provider explicitly: the default provider
            // cannot use a key it does not hold.
            KeyAgreement.getInstance("ECDH", ANDROID_KEYSTORE).run {
                init(entry.privateKey)
                doPhase(theirs, true)
                generateSecret()
            }
        }.getOrNull()
    }

    // ---- API 26-30: the key is sealed at rest ------------------------------

    private fun sealedIdentity(userId: String, deviceId: String): MessageIdentity? {
        val sealedKey = "$SEALED_PREFIX$userId"
        val jwkKey = "$JWK_PREFIX$userId"
        val sealed = prefs.getString(sealedKey, null)
        val storedJwk = prefs.getString(jwkKey, null)?.let(::readJwk)

        if (sealed != null && storedJwk != null) {
            val pkcs8 = cipher.open(sealed)?.let { Base64.decode(it, Base64.NO_WRAP) }
            // A key that will not unseal is a key that is gone — a Keystore
            // entry lost to a reset, or a record from another install. Minting
            // a fresh one is the only thing left to do, and it costs the same
            // history a cleared browser costs.
            if (pkcs8 != null) {
                EcMessageIdentity.restore(deviceId, pkcs8, storedJwk)?.let { return it }
            }
        }

        val minted = EcMessageIdentity.generate(deviceId)
        val bytes = Base64.encodeToString(minted.privateKeyBytes(), Base64.NO_WRAP)
        val sealedBytes = cipher.seal(bytes) ?: return null
        prefs.edit()
            .putString(sealedKey, sealedBytes)
            .putString(jwkKey, writeJwk(minted.publicKeyJwk))
            .commit()
        return minted
    }

    // The JWK is four short strings; a separator neither base64url nor "EC"
    // nor "P-256" can contain keeps them apart without a JSON dependency in a
    // module that has none.
    private fun writeJwk(jwk: PublicKeyJwk) = listOf(jwk.kty, jwk.crv, jwk.x, jwk.y).joinToString("|")

    private fun readJwk(stored: String): PublicKeyJwk? {
        val parts = stored.split("|")
        if (parts.size != 4) return null
        return PublicKeyJwk(parts[0], parts[1], parts[2], parts[3])
    }

    private companion object {
        const val ANDROID_KEYSTORE = "AndroidKeyStore"
        const val SEAL_ALIAS = "bookween.messages"
        const val KEY_PREFIX = "bookween.messages.key."
        const val DEVICE_PREFIX = "device:"
        const val SEALED_PREFIX = "sealed:"
        const val JWK_PREFIX = "jwk:"
    }
}
