package com.bookween.core.network

import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import kotlin.test.AfterTest
import kotlin.test.BeforeTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertTrue

/**
 * The three calls behind "Apply Now".
 *
 * A gate sheet whose only button dead-ends turns a product rule into a wall,
 * so these are tested as the flow they are rather than as three endpoints.
 */
class HttpVerificationSourceTest {

    private lateinit var server: MockWebServer
    private lateinit var verification: HttpVerificationSource

    @BeforeTest fun start() {
        server = MockWebServer().also { it.start() }
        verification = HttpVerificationSource(
            server.url("/").toString().trimEnd('/'),
            token = { "session-token" },
        )
    }

    @AfterTest fun stop() = server.shutdown()

    private fun json(code: Int, body: String) = MockResponse()
        .setResponseCode(code)
        .setHeader("Content-Type", "application/json")
        .setBody(body)

    @Test
    fun `the open categories arrive with the criteria the form prints`() = runTest {
        server.enqueue(
            json(
                200,
                """{"categories":[{"slug":"science","name":"Science","publicLabel":"Scientist",
                   "meaning":"Works in the sciences","criteria":"A degree or published research."}]}""",
            ),
        )
        val result = verification.categories()
        assertIs<CategoriesResult.Found>(result)
        val category = result.categories.single()
        assertEquals("science", category.slug)
        assertEquals("Science", category.name)
        assertEquals("Scientist", category.publicLabel)
        assertEquals("A degree or published research.", category.criteria)
        assertEquals("/api/verification/categories", server.takeRequest().path)
    }

    @Test
    fun `a category with no criteria is a category, not a parse failure`() = runTest {
        server.enqueue(json(200, """{"categories":[{"slug":"history","name":"History"}]}"""))
        val result = verification.categories()
        assertIs<CategoriesResult.Found>(result)
        assertEquals(null, result.categories.single().criteria)
    }

    @Test
    fun `a failed category list says so instead of loading forever`() = runTest {
        // The web swallows this — `.catch(() => {})` leaves the select reading
        // "Loading categories…" for good.
        server.enqueue(json(500, """{"error":"boom"}"""))
        assertIs<CategoriesResult.Failed>(verification.categories())
    }

    @Test
    fun `an application sends the three keys the route reads`() = runTest {
        server.enqueue(json(200, """{"id":"app-1","status":"pending"}"""))
        val result = verification.apply("science", "I study rivers.", listOf("doc-1"))
        assertIs<ApplyResult.Submitted>(result)
        assertEquals("app-1", result.id)

        val request = server.takeRequest()
        assertEquals("POST", request.method)
        assertEquals("/api/verification/applications", request.path)
        assertEquals("Bearer session-token", request.getHeader("Authorization"))
        val body = Json.parseToJsonElement(request.body.readUtf8()) as JsonObject
        assertEquals(setOf("category", "notes", "documentIds"), body.keys)
        assertEquals(1, (body["documentIds"] as JsonArray).size)
    }

    @Test
    fun `an application with no document sends an empty array, not a missing key`() = runTest {
        // The web form sends `documentIds: documentId ? [documentId] : []`, so
        // an application with nothing attached is a normal application.
        server.enqueue(json(200, """{"id":"app-1","status":"pending"}"""))
        verification.apply("science", "I study rivers.", emptyList())
        val body = Json.parseToJsonElement(server.takeRequest().body.readUtf8()) as JsonObject
        assertEquals(0, (body["documentIds"] as JsonArray).size)
    }

    @Test
    fun `a 409 is shown to the applicant, because it is the useful sentence`() = runTest {
        server.enqueue(json(409, """{"error":"You already have an application under review."}"""))
        val result = verification.apply("science", "notes", emptyList())
        assertIs<ApplyResult.Refused>(result)
        assertEquals("You already have an application under review.", result.message)
    }

    @Test
    fun `a 400 keeps the server's wording rather than a generic failure`() = runTest {
        server.enqueue(json(400, """{"error":"Notes must be 1000 characters or fewer."}"""))
        val result = verification.apply("science", "x".repeat(1200), emptyList())
        assertIs<ApplyResult.Refused>(result)
        assertEquals("Notes must be 1000 characters or fewer.", result.message)
    }

    @Test
    fun `a 401 is told apart from a refusal`() = runTest {
        server.enqueue(json(401, """{"error":"Not authenticated"}"""))
        assertEquals(ApplyResult.NotAuthenticated, verification.apply("science", "n", emptyList()))
    }

    @Test
    fun `a document upload returns the id the application then attaches`() = runTest {
        server.enqueue(json(200, """{"documentId":"doc-7"}"""))
        val result = verification.uploadDocument(byteArrayOf(1, 2, 3), "cv.pdf", "application/pdf")
        assertIs<DocumentResult.Uploaded>(result)
        assertEquals("doc-7", result.documentId)

        val sent = server.takeRequest()
        assertEquals("/api/verification/documents", sent.path)
        val body = sent.body.readUtf8()
        assertTrue("""name="file"""" in body, body)
        assertTrue("cv.pdf" in body, "the reviewer sees this filename")
    }

    @Test
    fun `a document the server refused carries its reason, limits and all`() = runTest {
        server.enqueue(json(400, """{"error":"Upload a PDF, JPG, or PNG file."}"""))
        val result = verification.uploadDocument(byteArrayOf(1), "x.gif", "image/gif")
        assertIs<DocumentResult.Refused>(result)
        assertEquals("Upload a PDF, JPG, or PNG file.", result.message)
    }

    @Test
    fun `a 200 with no documentId is a failure, not a silent success`() = runTest {
        server.enqueue(json(200, """{}"""))
        assertIs<DocumentResult.Failed>(
            verification.uploadDocument(byteArrayOf(1), "cv.pdf", "application/pdf"),
        )
    }

    @Test
    fun `the accepted document types are the route's three`() {
        assertEquals(
            listOf("application/pdf", "image/jpeg", "image/png"),
            VerificationDocuments.MIME_TYPES.toList(),
        )
        assertEquals(4 * 1024 * 1024, VerificationDocuments.MAX_BYTES)
    }
}
