package com.bookween.core.session

import androidx.test.core.app.ApplicationProvider
import android.content.Context
import com.bookween.core.network.AuthResult
import com.bookween.core.network.AuthSource
import com.bookween.core.network.OtpResult
import com.bookween.core.network.SessionDto
import com.bookween.core.network.SessionResult
import kotlinx.coroutines.test.runTest
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNull
import kotlin.test.assertTrue

@RunWith(RobolectricTestRunner::class)
class SessionTest {

    private val ariyan = SessionDto(
        token = "eVYBD3rJU1",
        userId = "u1",
        name = "আরিয়ান খান",
        email = "ariyanfiles@gmail.com",
        emailVerified = false,
        image = null,
    )

    private fun prefs() = ApplicationProvider.getApplicationContext<Context>()
        .getSharedPreferences("test-session", Context.MODE_PRIVATE)
        .also { it.edit().clear().commit() }

    /** Reversible, and readable — so a test can assert what was NOT written. */
    private class FakeCipher(
        private val sealFails: Boolean = false,
        private val openFails: Boolean = false,
    ) : TokenCipher {
        override fun seal(plain: String) = if (sealFails) null else "sealed(" + plain + ")"
        override fun open(sealed: String) =
            if (openFails) null else sealed.removePrefix("sealed(").removeSuffix(")")
    }

    private open class Stub(
        private val session: SessionResult = SessionResult.SignedOut,
    ) : AuthSource {
        var signedOut = false
        override suspend fun session(token: String) = session
        override suspend fun signOut(token: String): Boolean { signedOut = true; return true }
        override suspend fun signUp(name: String, email: String, password: String, dateOfBirth: String, gender: String) =
            AuthResult.Failed("not stubbed")
        override suspend fun signIn(email: String, password: String) = AuthResult.Failed("not stubbed")
        override suspend fun sendVerificationOtp(email: String) = OtpResult.Failed("not stubbed")
        override suspend fun verifyEmail(email: String, otp: String) = OtpResult.Failed("not stubbed")
        override suspend fun requestPasswordReset(email: String) = OtpResult.Failed("not stubbed")
        override suspend fun checkResetOtp(email: String, otp: String) = OtpResult.Failed("not stubbed")
        override suspend fun resetPassword(email: String, otp: String, password: String) = OtpResult.Failed("not stubbed")
    }

    // ---- the store ----

    @Test
    fun `what goes in comes back`() {
        val store = SecureSessionStore(prefs(), FakeCipher())

        store.save(ariyan)

        assertEquals(ariyan, store.read())
    }

    /**
     * The requirement is that the credential lives behind the Keystore, so
     * the invariant to hold is that NOTHING reaches the preferences except
     * what the cipher returned. A store that fell back to plaintext — on a
     * refusal, on a short token, on any path at all — would still pass a
     * round-trip test and fail this one.
     */
    @Test
    fun `only what the cipher returned is ever written`() {
        val prefs = prefs()
        val opaque = object : TokenCipher {
            override fun seal(plain: String) = "OPAQUE"
            override fun open(sealed: String): String? = null
        }

        SecureSessionStore(prefs, opaque).save(ariyan)

        assertEquals(listOf<Any?>("OPAQUE"), prefs.all.values.toList())
    }

    /**
     * The Keystore key can genuinely go: a backup restored onto a new handset,
     * a screen lock removed, an app's data cloned by a transfer tool. Keeping
     * the unreadable blob would leave a reader on a signed-in shell where
     * every request answers 401.
     */
    @Test
    fun `a sealed session that will not open is discarded, not kept`() {
        val prefs = prefs()
        SecureSessionStore(prefs, FakeCipher()).save(ariyan)

        val afterKeyLoss = SecureSessionStore(prefs, FakeCipher(openFails = true))
        assertNull(afterKeyLoss.read())
        // And gone, so the next launch does not try again.
        assertEquals(true, prefs.all.isEmpty())
    }

    @Test
    fun `a session that could not be sealed is not stored at all`() {
        val prefs = prefs()
        val store = SecureSessionStore(prefs, FakeCipher(sealFails = true))

        store.save(ariyan)

        assertNull(store.read())
        assertEquals(true, prefs.all.isEmpty())
    }

    @Test
    fun `stored rubbish is not a session`() {
        val prefs = prefs()
        prefs.edit().putString("session", "sealed(not json)").commit()

        assertNull(SecureSessionStore(prefs, FakeCipher()).read())
    }

    @Test
    fun `clearing removes it`() {
        val prefs = prefs()
        val store = SecureSessionStore(prefs, FakeCipher())
        store.save(ariyan)

        store.clear()

        assertNull(store.read())
    }

    // ---- the session ----

    @Test
    fun `with nothing stored the app opens signed out`() = runTest {
        val session = BookweenSession(SecureSessionStore(prefs(), FakeCipher()), Stub())

        session.restore()

        assertEquals(SessionState.SignedOut, session.state.value)
    }

    /**
     * Offline is not one of the things that ends a session. A reader on a
     * train opens their own app, not a sign-in screen — which is only
     * possible because the whole session is remembered, not just the token.
     */
    @Test
    fun `offline at launch keeps the reader signed in`() = runTest {
        val store = SecureSessionStore(prefs(), FakeCipher()).also { it.save(ariyan) }
        val session = BookweenSession(store, Stub(SessionResult.Offline("no connection")))

        session.restore()

        assertEquals(ariyan, assertIs<SessionState.SignedIn>(session.state.value).user)
    }

    @Test
    fun `a session the server no longer has is wiped at launch`() = runTest {
        val store = SecureSessionStore(prefs(), FakeCipher()).also { it.save(ariyan) }
        val session = BookweenSession(store, Stub(SessionResult.SignedOut))

        session.restore()

        assertEquals(SessionState.SignedOut, session.state.value)
        assertNull(store.read())
    }

    /**
     * Entering the code does not make a new session — it flips
     * `emailVerified` on the same one. The token must survive that, or every
     * reader is signed out the moment they verify.
     */
    @Test
    fun `verifying updates the reader without replacing the session`() = runTest {
        val store = SecureSessionStore(prefs(), FakeCipher()).also { it.save(ariyan) }
        val verified = ariyan.copy(emailVerified = true)
        val session = BookweenSession(store, Stub(SessionResult.Active(verified)))

        session.restore()

        val state = assertIs<SessionState.SignedIn>(session.state.value)
        assertEquals(true, state.emailVerified)
        assertEquals(ariyan.token, state.user.token)
        assertEquals(verified, store.read())
    }

    @Test
    fun `signing out tells the server and forgets locally`() = runTest {
        val store = SecureSessionStore(prefs(), FakeCipher()).also { it.save(ariyan) }
        val auth = Stub(SessionResult.Active(ariyan))
        val session = BookweenSession(store, auth)
        session.restore()

        session.signOut()

        assertEquals(true, auth.signedOut)
        assertEquals(SessionState.SignedOut, session.state.value)
        assertNull(store.read())
    }

    /**
     * A 401 from anywhere in the app. The row is already gone, so asking the
     * server to end it would only fail — and waiting for that answer would
     * leave the reader looking at a screen that cannot load.
     */
    @Test
    fun `a 401 elsewhere wipes the device without calling the server`() = runTest {
        val store = SecureSessionStore(prefs(), FakeCipher()).also { it.save(ariyan) }
        val auth = Stub(SessionResult.Active(ariyan))
        val session = BookweenSession(store, auth)
        session.restore()

        session.signOutLocally()

        assertEquals(false, auth.signedOut)
        assertEquals(SessionState.SignedOut, session.state.value)
        assertNull(store.read())
    }
}
