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
 * What the account screens ask for, and what they make of the answer.
 *
 * These assert the PATH as well as the parse. That is not ceremony: the first
 * version of `send()` built its URL with the interpolation escaped, so every
 * write went to a host called `${baseUrl.trimEnd('/')}` and no test of a
 * screen could have said so — the screen would simply have reported a failure,
 * which is exactly what a wrong password looks like.
 */
class HttpAccountSourceTest {

    private lateinit var server: MockWebServer
    private lateinit var account: HttpAccountSource

    @BeforeTest fun start() {
        server = MockWebServer().also { it.start() }
        account = HttpAccountSource(
            baseUrl = server.url("/").toString().trimEnd('/'),
            token = { "eVYBD3rJU1" },
        )
    }

    @AfterTest fun stop() = server.shutdown()

    private fun json(code: Int, body: String) = MockResponse()
        .setResponseCode(code)
        .setHeader("Content-Type", "application/json")
        .setBody(body)

    @Test
    fun `a policy is asked for by key and comes back whole`() = runTest {
        server.enqueue(
            json(
                200,
                """{"key":"moderation","route":"/policies/moderation","title":"Moderation Policy",
                    "updated":"24 August 2026","description":"How reports are decided.",
                    "intro":["Every report is read by a person."],
                    "sections":[{"heading":"What happens","paragraphs":["It is read."],
                                 "bullets":["Removed for everyone."]}],
                    "closing":"A decision is always explained.",
                    "related":[{"key":"appeals","route":"/policies/appeals","title":"Appeals & Enforcement"}]}""",
            ),
        )

        val policy = assertIs<AccountReadResult.Found<PolicyDto>>(account.policy("moderation")).value

        assertEquals("/api/v1/policies/moderation", server.takeRequest().path)
        assertEquals("Moderation Policy", policy.title)
        // Per document, and carried as sent: a client that substituted one
        // date for all twelve would be telling the reader the wrong thing
        // about eleven of them.
        assertEquals("24 August 2026", policy.updated)
        assertEquals(listOf("Every report is read by a person."), policy.intro)
        assertEquals(listOf("Removed for everyone."), policy.sections.single().bullets)
        assertEquals("Appeals & Enforcement", policy.related.single().title)
    }

    @Test
    fun `a policy that does not exist is a failure, not an empty document`() = runTest {
        server.enqueue(json(404, """{"error":"No such policy"}"""))

        assertIs<AccountReadResult.Failed>(account.policy("nonsense"))
    }

    @Test
    fun `the block list carries who was blocked and when`() = runTest {
        server.enqueue(
            json(
                200,
                """{"blocked":[{"id":"u2","name":"Someone Else","image":null,"code":"someoneelse7",
                    "blockedAt":"2026-09-04T10:00:00.000Z"}]}""",
            ),
        )

        val blocked = assertIs<AccountReadResult.Found<List<BlockedUserDto>>>(account.blocks()).value

        assertEquals("/api/v1/me/blocks", server.takeRequest().path)
        assertEquals("someoneelse7", blocked.single().code)
    }

    @Test
    fun `unblocking is a DELETE on that person's own block route`() = runTest {
        server.enqueue(json(200, """{"blocked":false}"""))

        assertEquals(SaveResult.Saved, account.unblock("u2"))

        val request = server.takeRequest()
        assertEquals("DELETE", request.method)
        assertEquals("/api/users/u2/block", request.path)
        assertEquals("Bearer eVYBD3rJU1", request.getHeader("Authorization"))
    }

    @Test
    fun `changing the address sends the password and the new address`() = runTest {
        server.enqueue(json(200, """{"ok":true}"""))

        assertEquals(SaveResult.Saved, account.startEmailChange("new@bookween.com", "hunter22"))

        val request = server.takeRequest()
        assertEquals("/api/user/email-change", request.path)
        val body = request.body.readUtf8()
        assertTrue(body.contains("\"newEmail\":\"new@bookween.com\""), body)
        assertTrue(body.contains("\"password\":\"hunter22\""), body)
    }

    @Test
    fun `a refused change is the server's own sentence`() = runTest {
        server.enqueue(json(400, """{"error":"That password is not right."}"""))

        val result = assertIs<SaveResult.Rejected>(
            account.startEmailChange("new@bookween.com", "wrong"),
        )

        assertEquals("That password is not right.", result.message)
    }

    @Test
    fun `Better-Auth's own refusal is read too, and it spells it differently`() = runTest {
        // `error` is our routes' field; Better-Auth answers with `message`.
        // Reading only one of the two turns a real explanation into "try again".
        server.enqueue(json(400, """{"code":"INVALID_PASSWORD","message":"Invalid password"}"""))

        val result = assertIs<SaveResult.Rejected>(account.changePassword("wrong", "hunter2222"))

        assertEquals("Invalid password", result.message)
        assertEquals("/api/auth/change-password", server.takeRequest().path)
    }

    @Test
    fun `changing the password signs out everywhere else`() = runTest {
        server.enqueue(json(200, """{"status":true}"""))

        assertEquals(SaveResult.Saved, account.changePassword("hunter22", "hunter2222"))

        // Not decoration: anyone holding a stolen session should not survive a
        // password change, and the flag is the only thing that ends theirs.
        assertTrue(server.takeRequest().body.readUtf8().contains("\"revokeOtherSessions\":true"))
    }

    @Test
    fun `deleting the account goes to Better-Auth with the password`() = runTest {
        server.enqueue(json(200, """{"success":true}"""))

        assertEquals(SaveResult.Saved, account.deleteAccount("hunter22"))

        val request = server.takeRequest()
        assertEquals("/api/auth/delete-user", request.path)
        assertTrue(request.body.readUtf8().contains("\"password\":\"hunter22\""))
    }

    @Test
    fun `a dead session is told apart from a refusal`() = runTest {
        server.enqueue(json(401, """{"error":"Not authenticated"}"""))

        assertEquals(SaveResult.NotAuthenticated, account.verifyEmailChange("1234567"))
    }
}
