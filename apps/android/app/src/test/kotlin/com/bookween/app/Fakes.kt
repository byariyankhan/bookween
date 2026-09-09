package com.bookween.app

import com.bookween.core.model.ProfileDto
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.AuthResult
import com.bookween.core.network.AuthSource
import com.bookween.core.network.OptionsResult
import com.bookween.core.network.OtpResult
import com.bookween.core.network.ProfileResult
import com.bookween.core.network.FollowingResult
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.ProfileReadResult
import com.bookween.core.network.ProfileSource
import com.bookween.core.network.WritersResult
import com.bookween.core.network.SaveResult
import com.bookween.core.network.SessionDto
import com.bookween.core.network.SessionResult
import com.bookween.core.session.BookweenSession
import com.bookween.core.session.SessionStore

/** A session store that forgets when the test ends, because it is a field. */
class MemoryStore(var held: SessionDto? = null) : SessionStore {
    override fun read() = held
    override fun save(session: SessionDto) { held = session }
    override fun clear() { held = null }
}

/**
 * An auth source that answers the launch check and nothing else.
 *
 * [session] is what `restore()` gets, which is the only call the navigation
 * tests make — everything else returns a failure so a test that strays into
 * it gets an obviously wrong answer rather than a plausible one.
 */
open class FakeAuth(private val session: SessionResult = SessionResult.SignedOut) : AuthSource {
    override suspend fun session(token: String) = session
    override suspend fun signOut(token: String) = true
    override suspend fun signUp(name: String, email: String, password: String, dateOfBirth: String, gender: String) =
        AuthResult.Failed("not stubbed")
    override suspend fun signIn(email: String, password: String) = AuthResult.Failed("not stubbed")
    override suspend fun sendVerificationOtp(email: String) = OtpResult.Failed("not stubbed")
    override suspend fun verifyEmail(email: String, otp: String) = OtpResult.Failed("not stubbed")
    override suspend fun requestPasswordReset(email: String) = OtpResult.Failed("not stubbed")
    override suspend fun checkResetOtp(email: String, otp: String) = OtpResult.Failed("not stubbed")
    override suspend fun resetPassword(email: String, otp: String, password: String) = OtpResult.Failed("not stubbed")
}

/** A profile the onboarding gate reads as finished, unless a test says otherwise. */
open class FakeProfiles(
    private val profile: ProfileDto = ProfileDto(
        bio = "", about = "", countryCode = "BD", regionCode = "A",
        interests = listOf("history"), languages = listOf("bengali"),
    ),
) : ProfileSource {
    override suspend fun profile() = ProfileResult.Found(profile)
    override suspend fun saveInterests(slugs: List<String>) = SaveResult.Saved
    override suspend fun saveLanguages(ids: List<String>) = SaveResult.Saved
    override suspend fun saveLocation(countryCode: String, regionCode: String) = SaveResult.Saved
    override suspend fun categories() = emptyList<TaxonomyEntryDto>()
    override suspend fun countries() = OptionsResult.Found(emptyList())
    override suspend fun regions(countryCode: String) = OptionsResult.Found(emptyList())
}

fun signedOutSession() = BookweenSession(MemoryStore(), FakeAuth())

fun signedInSession(
    emailVerified: Boolean = true,
    email: String = "ariyanfiles@gmail.com",
): BookweenSession {
    val user = SessionDto(
        token = "eVYBD3rJU1", userId = "u1", name = "আরিয়ান খান",
        email = email, emailVerified = emailVerified, image = null,
    )
    return BookweenSession(MemoryStore(user), FakeAuth(SessionResult.Active(user)))
}

/** A people source that answers empty, so a navigation test reaches its screens. */
open class FakePeople : PeopleSource {
    override suspend fun followingFeed() = FollowingResult.Found(emptyList())
    override suspend fun followedWriters() = WritersResult.Found(emptyList())
    override suspend fun profile(code: String) = ProfileReadResult.NotFound
    override suspend fun setFollowing(userId: String, following: Boolean) = true
    override suspend fun heartbeat() = true
}
