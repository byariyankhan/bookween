package com.bookween.core.network

import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertTrue

/**
 * The Kotlin client, driven against a real Better-Auth.
 *
 * `apps/web/scripts/verify-otp-contract.mjs` proves what the SERVER does;
 * HttpAuthSourceTest proves this client handles those shapes. Neither proves
 * that the requests this client actually builds are ones the server accepts —
 * a header it omits, a body key spelled differently, a Content-Type the plugin
 * refuses. This does, by signing an account up and taking it all the way
 * through with nothing mocked.
 *
 * NEVER runs by accident, and never against production. It needs a base URL
 * passed explicitly, because it writes: it creates accounts, resets a
 * password and deletes its own rows afterwards.
 *
 *   # start the throwaway stack first — see verify-otp-contract.mjs's header
 *   ./gradlew :core:network:test \
 *     -Dbookween.stack=http://127.0.0.1:3113 --tests '*LiveAuthTest*'
 *
 * The verification code is read straight out of the throwaway database with
 * psql, which is the only way a client can know it: the real one arrives by
 * email. That is also why this cannot point at production — it would need the
 * production database to work, and it must never have it.
 */
class LiveAuthTest {

    private val base: String? = System.getProperty("bookween.stack")

    /** A skip that SAYS it skipped, so a missing flag is not mistaken for a pass. */
    private fun skipped(name: String): Boolean {
        if (base == null) println("LIVE-SKIPPED: $name (pass -Dbookween.stack=http://127.0.0.1:3113 to run it)")
        return base == null
    }

    private fun psql(query: String): String = ProcessBuilder(
        "psql", "-h", "127.0.0.1", "-p", "55432", "-U", "bookween", "-d", "bookween_e2e", "-tAc", query,
    ).redirectErrorStream(true).start().let { process ->
        val output = process.inputStream.bufferedReader().readText().trim()
        process.waitFor()
        output
    }

    private fun codeFor(kind: String, email: String): String? =
        psql("select split_part(value, ':', 1) from verification where identifier = '$kind-otp-$email' order by \"createdAt\" desc limit 1")
            .takeIf { it.isNotBlank() }

    private fun cleanUp() {
        psql("delete from \"user\" where email like '%@live.test'")
        psql("delete from verification where identifier like '%@live.test'")
    }

    @Test
    fun `a reader signs up, verifies, is signed in, and signs out`() = runTest {
        if (skipped("the whole sign-up flow")) return@runTest
        val auth = HttpAuthSource(baseUrl = base!!)
        val email = "flow@live.test"
        cleanUp()

        // 1. Sign up. A Bengali name, because that is the audience, and the
        //    UTC-midnight date of birth AuthValidation produces.
        val signedUp = auth.signUp(
            name = "আরিয়ান খান",
            email = email,
            password = "throwaway-password-123",
            dateOfBirth = "1990-05-20T00:00:00.000Z",
            gender = "male",
        )
        val session = assertIs<AuthResult.SignedIn>(signedUp, "sign-up said: $signedUp").session
        assertEquals("আরিয়ান খান", session.name)
        assertEquals(false, session.emailVerified, "a new account must not be verified yet")

        // 2. The session works before verification — which is what lets a
        //    reader close the app and come back to the code screen.
        val before = auth.session(session.token)
        assertEquals(false, assertIs<SessionResult.Active>(before).session.emailVerified)

        // 3. A wrong code is retryable, not fatal.
        val wrong = auth.verifyEmail(email, "0000000")
        assertIs<OtpResult.Wrong>(wrong, "a first wrong code said: $wrong")

        // 4. The real code, read the only way a test can.
        val code = codeFor("email-verification", email)
        assertTrue(code != null && code.matches(Regex("\\d{7}")), "no seven-digit code in the database: $code")
        assertEquals(OtpResult.Done, auth.verifyEmail(email, code!!))

        // 5. The SAME token, still good, now verified. If this failed, the app
        //    would have to sign every new reader in a second time.
        val after = assertIs<SessionResult.Active>(auth.session(session.token)).session
        assertEquals(true, after.emailVerified)
        assertEquals(session.token, after.token)

        // 6. The profile endpoint, which was 403 a moment ago.
        val profiles = HttpProfileSource(baseUrl = base, token = { session.token })
        val profile = assertIs<ProfileResult.Found>(profiles.profile()).profile
        assertEquals(emptyList(), profile.interests)

        // 7. Sign out — the one with the empty-body trap in it.
        assertTrue(auth.signOut(session.token), "sign-out failed")
        assertEquals(SessionResult.SignedOut, auth.session(session.token))

        cleanUp()
        println("LIVE: signed up, verified and signed out $email")
    }

    @Test
    fun `the three onboarding writes are accepted as this client sends them`() = runTest {
        if (skipped("onboarding writes")) return@runTest
        val auth = HttpAuthSource(baseUrl = base!!)
        val email = "onboard@live.test"
        cleanUp()

        val session = assertIs<AuthResult.SignedIn>(
            auth.signUp("Onboard Reader", email, "throwaway-password-123", "1990-05-20T00:00:00.000Z", "other"),
        ).session
        val code = codeFor("email-verification", email)!!
        assertEquals(OtpResult.Done, auth.verifyEmail(email, code))

        val profiles = HttpProfileSource(baseUrl = base, token = { session.token })

        val categories = profiles.categories()
        assertTrue(categories.size >= 2, "the taxonomy came back with ${categories.size} categories")
        assertEquals(SaveResult.Saved, profiles.saveInterests(categories.take(2).map { it.slug }))
        assertEquals(SaveResult.Saved, profiles.saveLanguages(listOf("bengali", "english")))

        val countries = assertIs<OptionsResult.Found>(profiles.countries()).options
        assertTrue(countries.any { it.code == "BD" }, "no Bangladesh in ${countries.size} countries")
        val regions = assertIs<OptionsResult.Found>(profiles.regions("BD")).options
        assertEquals(SaveResult.Saved, profiles.saveLocation("BD", regions.first().code))

        // And the gate this client computes agrees with the answers it wrote.
        val profile = assertIs<ProfileResult.Found>(profiles.profile()).profile
        assertEquals(null, com.bookween.core.model.OnboardingGate.firstMissingStep(profile))

        cleanUp()
        println("LIVE: onboarded $email through all three steps")
    }

    @Test
    fun `a refused save comes back with the server's own sentence`() = runTest {
        if (skipped("a refused save")) return@runTest
        val auth = HttpAuthSource(baseUrl = base!!)
        val email = "refused@live.test"
        cleanUp()

        val session = assertIs<AuthResult.SignedIn>(
            auth.signUp("Refused Reader", email, "throwaway-password-123", "1990-05-20T00:00:00.000Z", "other"),
        ).session
        assertEquals(OtpResult.Done, auth.verifyEmail(email, codeFor("email-verification", email)!!))

        val profiles = HttpProfileSource(baseUrl = base, token = { session.token })
        val tooMany = profiles.saveInterests(profiles.categories().map { it.slug }.take(7))

        // Not a shape this test invented — whatever the server says is what a
        // reader will read, and this asserts the client puts it in front of
        // them rather than swallowing it.
        val rejected = assertIs<SaveResult.Rejected>(tooMany, "seven interests said: $tooMany")
        assertTrue(rejected.message.isNotBlank(), "refused with no explanation")
        println("LIVE: the server refused seven interests with — ${rejected.message}")

        cleanUp()
    }
}
