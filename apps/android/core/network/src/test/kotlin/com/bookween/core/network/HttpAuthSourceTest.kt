package com.bookween.core.network

import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import kotlin.test.AfterTest
import kotlin.test.BeforeTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertTrue

/**
 * The auth calls, against a real socket.
 *
 * Every assertion about a request body here is an assertion about a screen
 * that would otherwise fail for a reason its author could not see: the empty
 * sign-out body, the OTP `type`, the raw token rather than the signed one.
 */
class HttpAuthSourceTest {

    private lateinit var server: MockWebServer
    private lateinit var auth: HttpAuthSource

    @BeforeTest fun start() {
        server = MockWebServer().also { it.start() }
        auth = HttpAuthSource(baseUrl = server.url("/").toString().trimEnd('/'))
    }

    @AfterTest fun stop() = server.shutdown()

    private fun json(code: Int, body: String) = MockResponse()
        .setResponseCode(code)
        .setHeader("Content-Type", "application/json")
        .setBody(body)

    private val signedIn = """
        {"token":"eVYBD3rJU1","user":{"id":"u1","name":"আরিয়ান খান",
         "email":"ariyanfiles@gmail.com","emailVerified":false,"image":null}}
    """.trimIndent()

    @Test
    fun `sign-in keeps the raw token from the body`() = runTest {
        server.enqueue(json(200, signedIn))

        val result = auth.signIn("ariyanfiles@gmail.com", "correct horse")

        val session = assertIs<AuthResult.SignedIn>(result).session
        assertEquals("eVYBD3rJU1", session.token)
        assertEquals("আরিয়ান খান", session.name)
        assertEquals(false, session.emailVerified)

        val request = server.takeRequest()
        assertEquals("/api/auth/sign-in/email", request.path)
        assertEquals("application/json; charset=utf-8", request.getHeader("Content-Type"))
    }

    /**
     * A password is arbitrary text. Building the body by hand — which is how
     * the other sources in this module build theirs — either corrupts it or
     * lets it break out of its own string.
     */
    @Test
    fun `a password with a quote and a backslash survives the request`() = runTest {
        server.enqueue(json(200, signedIn))
        val nasty = """he said "hi" \ then {"admin":true}"""

        auth.signIn("ariyanfiles@gmail.com", nasty)

        val body = server.takeRequest().body.readUtf8()
        // Round-tripped rather than string-matched: the point is that the
        // server reads back exactly what was typed.
        val decoded = kotlinx.serialization.json.Json.parseToJsonElement(body)
        assertEquals(
            nasty,
            (decoded as kotlinx.serialization.json.JsonObject)["password"]
                .let { (it as kotlinx.serialization.json.JsonPrimitive).content },
        )
    }

    @Test
    fun `a Bengali name reaches the server as itself`() = runTest {
        server.enqueue(json(200, signedIn))

        auth.signUp("আরিয়ান খান", "a@b.com", "password1", "1990-05-20T00:00:00.000Z", "male")

        val request = server.takeRequest()
        assertEquals("/api/auth/sign-up/email", request.path)
        val body = kotlinx.serialization.json.Json.parseToJsonElement(request.body.readUtf8())
            as kotlinx.serialization.json.JsonObject
        assertEquals("আরিয়ান খান", (body["name"] as kotlinx.serialization.json.JsonPrimitive).content)
        assertEquals(
            "1990-05-20T00:00:00.000Z",
            (body["dateOfBirth"] as kotlinx.serialization.json.JsonPrimitive).content,
        )
    }

    @Test
    fun `a refusal shows the server's own words`() = runTest {
        server.enqueue(json(401, """{"message":"Invalid email or password","code":"INVALID"}"""))

        val result = auth.signIn("a@b.com", "wrong")

        assertEquals("Invalid email or password", assertIs<AuthResult.Rejected>(result).message)
    }

    /** A 5xx has no message written for a reader, and must not be shown as one. */
    @Test
    fun `a server fault is not dressed up as a refusal`() = runTest {
        server.enqueue(json(500, """{"message":"boom"}"""))

        assertIs<AuthResult.Failed>(auth.signIn("a@b.com", "x"))
    }

    /**
     * A suspension, told apart from every other refusal.
     *
     * The body is copied from a real run of
     * `apps/web/scripts/verify-suspension-contract.mjs`. It is a 403, which
     * would otherwise read as an ordinary refusal and put "Your account is
     * suspended." in a red line above a button the reader can keep pressing.
     */
    @Test
    fun `a suspension is its own answer, and carries the reason`() = runTest {
        server.enqueue(
            json(
                403,
                """{"code":"ACCOUNT_SUSPENDED","message":"Your account is suspended.",
                    "reason":"Repeated plagiarism after a warning."}""",
            ),
        )

        val result = auth.signIn("a@b.com", "correct")

        val suspended = assertIs<AuthResult.Suspended>(result)
        assertEquals("Your account is suspended.", suspended.message)
        assertEquals("Repeated plagiarism after a warning.", suspended.reason)
    }

    /** Staff record a reason or they do not, and the screen must read either way. */
    @Test
    fun `a suspension with no recorded reason is still a suspension`() = runTest {
        server.enqueue(json(403, """{"code":"ACCOUNT_SUSPENDED","message":"Your account is suspended."}"""))

        assertEquals(null, assertIs<AuthResult.Suspended>(auth.signIn("a@b.com", "x")).reason)
    }

    /**
     * The wrong password on a suspended account is the ORDINARY refusal — the
     * server checks suspension only after the password, so this must not be
     * read as a suspension. Measured against the real server.
     */
    @Test
    fun `an ordinary refusal is not a suspension`() = runTest {
        server.enqueue(json(401, """{"message":"Invalid email or password","code":"INVALID_EMAIL_OR_PASSWORD"}"""))

        assertIs<AuthResult.Rejected>(auth.signIn("a@b.com", "wrong"))
    }

    @Test
    fun `rate limiting is its own answer, with the server's hint`() = runTest {
        server.enqueue(MockResponse().setResponseCode(429).setHeader("Retry-After", "300"))

        assertEquals(300, assertIs<AuthResult.RateLimited>(auth.signIn("a@b.com", "x")).retryAfterSeconds)
    }

    @Test
    fun `a 200 with no session in it is a fault, not a sign-in`() = runTest {
        server.enqueue(json(200, """{"user":{"id":"u1"}}"""))

        assertIs<AuthResult.Failed>(auth.signIn("a@b.com", "x"))
    }

    @Test
    fun `verification asks for the type the plugin expects`() = runTest {
        server.enqueue(json(200, """{"success":true}"""))

        assertEquals(OtpResult.Done, auth.sendVerificationOtp("a@b.com"))

        val body = server.takeRequest().body.readUtf8()
        assertTrue(body.contains(""""type":"email-verification""""), body)
    }

    @Test
    fun `a reset code is checked as a forget-password code, not a verification one`() = runTest {
        server.enqueue(json(200, """{"success":true}"""))

        auth.checkResetOtp("a@b.com", "1234567")

        val body = server.takeRequest().body.readUtf8()
        assertTrue(body.contains(""""type":"forget-password""""), body)
    }

    /**
     * The difference the screen turns on: a wrong code is retried in place, a
     * dead one can only be replaced.
     *
     * These are the REAL answers, copied from a run of
     * `apps/web/scripts/verify-otp-contract.mjs` against Better-Auth — not
     * invented shapes. The status codes differ between them and the prose does
     * not always, which is why the machine-readable `code` is what decides.
     */
    @Test
    fun `a wrong code and a dead one are told apart by the server's own code`() = runTest {
        server.enqueue(json(400, """{"message":"Invalid OTP","code":"INVALID_OTP"}"""))
        assertIs<OtpResult.Wrong>(auth.verifyEmail("a@b.com", "0000000"))

        server.enqueue(json(400, """{"message":"OTP expired","code":"OTP_EXPIRED"}"""))
        assertIs<OtpResult.Dead>(auth.verifyEmail("a@b.com", "0000000"))

        // The fourth wrong try, which is a 403 rather than a 400.
        server.enqueue(json(403, """{"message":"Too many attempts","code":"TOO_MANY_ATTEMPTS"}"""))
        assertIs<OtpResult.Dead>(auth.verifyEmail("a@b.com", "0000000"))
    }

    /** If the plugin ever stops sending `code`, the prose still decides. */
    @Test
    fun `the message still decides when there is no code`() = runTest {
        server.enqueue(json(400, """{"message":"Too many attempts"}"""))
        assertIs<OtpResult.Dead>(auth.verifyEmail("a@b.com", "0000000"))

        server.enqueue(json(400, """{"message":"Invalid OTP"}"""))
        assertIs<OtpResult.Wrong>(auth.verifyEmail("a@b.com", "0000000"))
    }

    /**
     * The trap this whole distinction exists for.
     *
     * Once the fourth try discards the stored code, every try after it is
     * answered `400 INVALID_OTP` again — because there is no longer a code to
     * be wrong about. The source reports that honestly as Wrong; it is the
     * SCREEN that must remember it already saw Dead and stop offering another
     * try. This test pins the source's half so the screen's half cannot be
     * blamed for it later.
     */
    @Test
    fun `after the code is discarded the server goes back to saying merely invalid`() = runTest {
        server.enqueue(json(403, """{"message":"Too many attempts","code":"TOO_MANY_ATTEMPTS"}"""))
        assertIs<OtpResult.Dead>(auth.verifyEmail("a@b.com", "0000000"))

        server.enqueue(json(400, """{"message":"Invalid OTP","code":"INVALID_OTP"}"""))
        assertIs<OtpResult.Wrong>(auth.verifyEmail("a@b.com", "0000000"))
    }

    /**
     * The trap from the contract: a bodyless POST is `415 Content-Type is
     * required`, and a JSON content-type carrying nothing is `400 Invalid
     * JSON`. Neither error mentions authentication.
     */
    @Test
    fun `sign-out sends an empty JSON object, not an empty request`() = runTest {
        server.enqueue(json(200, """{"success":true}"""))

        assertTrue(auth.signOut("eVYBD3rJU1"))

        val request = server.takeRequest()
        assertEquals("/api/auth/sign-out", request.path)
        assertEquals("{}", request.body.readUtf8())
        assertEquals("application/json; charset=utf-8", request.getHeader("Content-Type"))
        assertEquals("Bearer eVYBD3rJU1", request.getHeader("Authorization"))
    }

    @Test
    fun `the session call presents the token as a bearer credential`() = runTest {
        server.enqueue(json(200, """{"session":{"id":"s1"},"user":{"id":"u1","name":"আরিয়ান",
            "email":"a@b.com","emailVerified":true,"image":null}}"""))

        val result = auth.session("eVYBD3rJU1")

        val session = assertIs<SessionResult.Active>(result).session
        assertEquals(true, session.emailVerified)
        assertEquals("eVYBD3rJU1", session.token)
        assertEquals("Bearer eVYBD3rJU1", server.takeRequest().getHeader("Authorization"))
    }

    /**
     * Better-Auth answers 200 with a literal `null` when there is no session.
     * Read as a parse failure, a dead token would stay on the device forever
     * and every screen would keep showing a signed-in shell with no data.
     */
    @Test
    fun `a 200 null session means signed out, not a broken response`() = runTest {
        server.enqueue(json(200, "null"))

        assertEquals(SessionResult.SignedOut, auth.session("gone"))
    }

    @Test
    fun `a 401 means the row is gone`() = runTest {
        server.enqueue(json(401, """{"message":"Unauthorized"}"""))

        assertEquals(SessionResult.SignedOut, auth.session("gone"))
    }

    @Test
    fun `no server at all is offline, not a refusal`() = runTest {
        val dead = HttpAuthSource(baseUrl = "http://127.0.0.1:1")

        assertIs<AuthResult.Offline>(dead.signIn("a@b.com", "x"))
        assertIs<OtpResult.Offline>(dead.verifyEmail("a@b.com", "1234567"))
        assertIs<SessionResult.Offline>(dead.session("t"))
        assertEquals(false, dead.signOut("t"))
    }
}
