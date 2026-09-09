package com.bookween.core.session

import com.bookween.core.network.AuthResult
import com.bookween.core.network.AuthSource
import com.bookween.core.network.OtpResult
import com.bookween.core.network.SessionDto
import com.bookween.core.network.SessionResult
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Who is signed in, as the app sees it.
 *
 * The three states the API contract insists a client keep apart are three
 * states here, and [SignedIn.emailVerified] is the third: a reader who has
 * signed up but not entered their code holds a perfectly good session and is
 * answered 403 by nearly every route. Treating that as signed-out strands
 * every new reader on their first launch; treating it as signed-in shows them
 * a feed that cannot load.
 */
sealed interface SessionState {
    /** Before the stored token has been looked at. Not the same as signed out. */
    data object Unknown : SessionState

    data object SignedOut : SessionState

    data class SignedIn(val user: SessionDto) : SessionState {
        val emailVerified: Boolean get() = user.emailVerified
    }
}

/**
 * The one place that knows whether there is a token and what it is worth.
 *
 * No Compose here: this module has no UI dependency, so the state is a
 * [StateFlow] the screens collect. That also makes every transition testable
 * without composing anything.
 */
class BookweenSession(
    private val store: SessionStore,
    private val auth: AuthSource,
) {
    private val _state = MutableStateFlow<SessionState>(SessionState.Unknown)
    val state: StateFlow<SessionState> = _state.asStateFlow()

    /** For the HTTP sources, which take a `() -> String?`. */
    fun token(): String? = (_state.value as? SessionState.SignedIn)?.user?.token ?: store.read()?.token

    /**
     * What happens at launch.
     *
     * A stored token is CHECKED, not trusted: it may have been revoked from
     * another device, expired, or belong to a suspended account, and all three
     * look identical until the server is asked. But being offline is none of
     * those — a reader on a train stays signed in with what the device
     * remembers, because signing them out for a lost connection would lose
     * work and teach them not to trust the app.
     */
    suspend fun restore() {
        val remembered = store.read()
        if (remembered == null) {
            _state.value = SessionState.SignedOut
            return
        }
        // Signed in FIRST, from what the device remembers, and only then
        // checked. This ordering is why the whole session is stored and not
        // just the token: a reader who opens the app on a train sees their
        // own app, not a sign-in screen, because being offline is not one of
        // the things that ends a session.
        _state.value = SessionState.SignedIn(remembered)
        when (val result = auth.session(remembered.token)) {
            // Revoked from another device, expired, or suspended — all three
            // look identical here, and all three mean the same thing.
            SessionResult.SignedOut -> signOutLocally()
            is SessionResult.Active -> adopt(result.session)
            // Offline or a 5xx: the session is not known to be bad, so it is
            // kept. The next call that gets a real 401 will clear it.
            is SessionResult.Offline, is SessionResult.Failed -> Unit
        }
    }

    suspend fun signIn(email: String, password: String): AuthResult =
        auth.signIn(email, password).also { if (it is AuthResult.SignedIn) adopt(it.session) }

    suspend fun signUp(
        name: String,
        email: String,
        password: String,
        dateOfBirth: String,
        gender: String,
    ): AuthResult = auth.signUp(name, email, password, dateOfBirth, gender)
        .also { if (it is AuthResult.SignedIn) adopt(it.session) }

    /**
     * The verification code, and the reset flow.
     *
     * These go through the session rather than straight to [AuthSource]
     * because the session is what knows whether any of them changed who is
     * signed in — verifying does (the user becomes verified), resetting does
     * (`revokeSessionsOnPasswordReset` kills every session including this
     * device's). A screen calling the source directly would be right about the
     * network and wrong about the app.
     */
    suspend fun sendVerificationOtp(email: String): OtpResult = auth.sendVerificationOtp(email)

    suspend fun verifyEmail(email: String, otp: String): OtpResult = auth.verifyEmail(email, otp)

    suspend fun requestPasswordReset(email: String): OtpResult = auth.requestPasswordReset(email)

    suspend fun checkResetOtp(email: String, otp: String): OtpResult = auth.checkResetOtp(email, otp)

    /**
     * A successful reset signs every device out, this one included — the
     * server does it, and pretending otherwise would leave the app holding a
     * token that answers 401 to everything.
     */
    suspend fun resetPassword(email: String, otp: String, password: String): OtpResult =
        auth.resetPassword(email, otp, password).also { if (it == OtpResult.Done) signOutLocally() }

    /**
     * After the code is accepted. The session row does not change, only
     * `emailVerified` on the user — so the token is kept and the state is
     * re-read rather than signed in again.
     */
    suspend fun refresh() {
        val token = token() ?: return
        when (val result = auth.session(token)) {
            is SessionResult.Active -> adopt(result.session)
            SessionResult.SignedOut -> signOutLocally()
            else -> Unit
        }
    }

    /** Ends this device's session and leaves every other device signed in. */
    suspend fun signOut() {
        token()?.let { auth.signOut(it) }
        signOutLocally()
    }

    /**
     * What a 401 from anywhere in the app means: the row is gone. Wiping
     * without asking the server is the point — the token is already worthless,
     * and a call to sign out with it would only fail.
     */
    fun signOutLocally() {
        store.clear()
        _state.value = SessionState.SignedOut
    }

    private fun adopt(session: SessionDto) {
        store.save(session)
        _state.value = SessionState.SignedIn(session)
    }
}
