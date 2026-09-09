package com.bookween.core.session

import android.content.SharedPreferences
import com.bookween.core.network.SessionDto
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * What this device remembers about who is signed in.
 *
 * The whole session, not only the token, and that is what makes an offline
 * launch work: the app has to be able to open as the reader it last knew
 * about, and their name and verification state are not recoverable from a
 * token without asking the server — which is the one thing it cannot do.
 *
 * An interface because the thing behind it — the Android Keystore — does not
 * exist off a device, so the app is built against this and the storage rules
 * are tested against a fake cipher.
 */
interface SessionStore {
    fun read(): SessionDto?
    fun save(session: SessionDto)
    fun clear()
}

/**
 * Turns a session into something only this device can read back.
 *
 * Split out from [SessionStore] deliberately. Robolectric has no
 * AndroidKeyStore — `KeyStore.getInstance("AndroidKeyStore")` throws
 * "AndroidKeyStore not found", verified in this container rather than assumed
 * — so a store that called the Keystore directly could not be tested at all.
 * With the cipher behind this interface, every rule that decides whether a
 * reader stays signed in is testable, and the one part that cannot be is small
 * enough to review by eye.
 */
interface TokenCipher {
    /** Null when the device refused to seal — nothing is then stored. */
    fun seal(plain: String): String?

    /** Null when the sealed value cannot be read back on this device any more. */
    fun open(sealed: String): String?
}

/**
 * The session, encrypted, in this app's own preferences.
 *
 * Two rules here are not obvious and both come from what a phone does to an
 * app over time:
 *
 * A sealed value that will not open is DISCARDED, not returned and not kept.
 * The Keystore key can genuinely disappear — a backup restored onto a new
 * handset, a screen lock removed, an app's data cloned by a device-transfer
 * tool. Keeping the unreadable blob would leave a reader in a state where
 * every screen says signed in and every request says 401.
 *
 * And a session that could not be sealed is not stored in the clear. There is
 * no fallback path here on purpose: the requirement is that the credential
 * lives behind the Keystore, and a silent downgrade to plaintext is the exact
 * failure that requirement exists to prevent.
 */
class SecureSessionStore(
    private val prefs: SharedPreferences,
    private val cipher: TokenCipher,
) : SessionStore {

    private val json = Json { ignoreUnknownKeys = true }

    override fun read(): SessionDto? {
        val sealed = prefs.getString(KEY, null) ?: return null
        val session = cipher.open(sealed)?.let(::decode)
        if (session == null) {
            clear()
            return null
        }
        return session
    }

    override fun save(session: SessionDto) {
        val sealed = cipher.seal(encode(session))
        if (sealed == null) {
            // Not "leave whatever was there": the old session is not this
            // reader's any more.
            clear()
            return
        }
        prefs.edit().putString(KEY, sealed).apply()
    }

    override fun clear() {
        prefs.edit().remove(KEY).apply()
    }

    private fun encode(session: SessionDto) = buildJsonObject {
        put("token", session.token)
        put("userId", session.userId)
        put("name", session.name)
        put("email", session.email)
        put("emailVerified", session.emailVerified)
        session.image?.let { put("image", it) }
    }.toString()

    private fun decode(raw: String): SessionDto? {
        val root = runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject ?: return null
        // A stored session with no token is not a session. Anything else can
        // be defaulted; this cannot.
        val token = root.string("token")?.takeIf { it.isNotEmpty() } ?: return null
        return SessionDto(
            token = token,
            userId = root.string("userId").orEmpty(),
            name = root.string("name").orEmpty(),
            email = root.string("email").orEmpty(),
            emailVerified = (root["emailVerified"] as? JsonPrimitive)?.booleanOrNull ?: false,
            image = root.string("image"),
        )
    }

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private companion object {
        const val KEY = "session"
    }
}
