package com.bookween.core.network

import com.bookween.core.model.BlockKind
import com.bookween.core.model.EditorBlock
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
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
 * The write endpoints, against the shapes a real server sent.
 *
 * Bodies here were copied from a run of
 * `apps/web/scripts/verify-write-contract.mjs`.
 */
class HttpWriteSourceTest {

    private lateinit var server: MockWebServer
    private lateinit var write: HttpWriteSource

    @BeforeTest fun start() {
        server = MockWebServer().also { it.start() }
        write = HttpWriteSource(server.url("/").toString().trimEnd('/'), token = { "t" })
    }

    @AfterTest fun stop() = server.shutdown()

    private fun json(code: Int, body: String) = MockResponse()
        .setResponseCode(code)
        .setHeader("Content-Type", "application/json")
        .setBody(body)

    // ---- the gate: four outcomes, in the site's order ----

    @Test
    fun `a verified writer is allowed`() = runTest {
        server.enqueue(
            json(200, """{"application":null,"verifiedCategory":"author","verifiedCategoryLabel":"Verified Author"}"""),
        )

        val gate = assertIs<WriterGate.Allowed>(write.gate())

        assertEquals("author", gate.categorySlug)
        assertEquals("Verified Author", gate.categoryLabel)
    }

    /**
     * verifiedCategory is the WHOLE decision. An approved application with no
     * category on the profile is not a writer — the gate reads the profile,
     * not the application.
     */
    @Test
    fun `an approved application without a category on the profile is still not allowed`() = runTest {
        server.enqueue(
            json(200, """{"application":{"status":"approved","category":"author","categoryName":"Author"},
                "verifiedCategory":null}"""),
        )

        assertIs<WriterGate.NotAllowed>(write.gate())
    }

    @Test
    fun `a pending application is its own screen`() = runTest {
        server.enqueue(
            json(200, """{"application":{"status":"pending","category":"author","categoryName":"Author",
                "createdAt":"2026-09-01T00:00:00.000Z","decisionReason":null},"verifiedCategory":null}"""),
        )

        val gate = assertIs<WriterGate.Pending>(write.gate())

        assertEquals("Author", gate.categoryName)
        assertEquals("2026-09-01T00:00:00.000Z", gate.submittedAt)
    }

    /** A rejected application and no application at all land on the same screen. */
    @Test
    fun `a rejected application and none at all are both the sheet`() = runTest {
        server.enqueue(
            json(200, """{"application":{"status":"rejected","category":"author",
                "decisionReason":"Not enough published work."},"verifiedCategory":null}"""),
        )
        assertEquals("Not enough published work.", assertIs<WriterGate.NotAllowed>(write.gate()).lastDecisionReason)

        server.enqueue(json(200, """{"application":null,"verifiedCategory":null}"""))
        assertEquals(null, assertIs<WriterGate.NotAllowed>(write.gate()).lastDecisionReason)
    }

    @Test
    fun `no session is its own answer, not a refusal to write`() = runTest {
        server.enqueue(json(401, """{"error":"Not authenticated"}"""))

        assertEquals(WriterGate.NotAuthenticated, write.gate())
    }

    // ---- saving ----

    /**
     * The one web behaviour that must NOT be ported: its autosave swallows
     * every error and then says "Saved". There is no way to spell that here.
     */
    @Test
    fun `a save is only saved when the server said so`() = runTest {
        server.enqueue(json(200, """{"savedAt":"2026-09-09T05:11:28.692Z"}"""))
        assertEquals(
            "2026-09-09T05:11:28.692Z",
            assertIs<SaveDraftResult.Saved>(write.saveDraft("d1", title = "x")).savedAt,
        )

        server.enqueue(json(401, """{"error":"Not authenticated"}"""))
        assertEquals(SaveDraftResult.NotAuthenticated, write.saveDraft("d1", title = "x"))

        server.enqueue(json(429, """{"error":"Too many requests"}"""))
        assertIs<SaveDraftResult.RateLimited>(write.saveDraft("d1", title = "x"))

        server.enqueue(json(500, ""))
        assertIs<SaveDraftResult.Failed>(write.saveDraft("d1", title = "x"))
    }

    /**
     * The gate is re-read fresh per request and can flip between two
     * keystrokes, so a 403 mid-edit is a real case and not a startup one.
     */
    @Test
    fun `a 403 while typing carries the server's own sentence`() = runTest {
        server.enqueue(
            json(403, """{"error":"Only verified writers can write articles. Apply for verification from your profile."}"""),
        )

        assertEquals(
            "Only verified writers can write articles. Apply for verification from your profile.",
            assertIs<SaveDraftResult.NotAllowed>(write.saveDraft("d1", title = "x")).message,
        )
    }

    /**
     * Partial, and this is the founder's August bug: a screen that sends every
     * field blanks what another screen wrote. Only the named keys go.
     */
    @Test
    fun `a save sends only the fields it was given`() = runTest {
        server.enqueue(json(200, """{"savedAt":"2026-09-09T05:00:00.000Z"}"""))

        write.saveDraft("d1", language = "bengali")

        val body = Json.parseToJsonElement(server.takeRequest().body.readUtf8()) as JsonObject
        assertEquals(setOf("language"), body.keys)
    }

    @Test
    fun `the body goes as Tiptap JSON under content`() = runTest {
        server.enqueue(json(200, """{"savedAt":"2026-09-09T05:00:00.000Z"}"""))

        write.saveDraft(
            "d1",
            blocks = listOf(EditorBlock(0, BlockKind.PARAGRAPH, "নদীর কথা বলি।")),
        )

        val request = server.takeRequest()
        assertEquals("PUT", request.method)
        assertEquals("/api/articles/d1/draft", request.path)
        val body = Json.parseToJsonElement(request.body.readUtf8()) as JsonObject
        assertEquals(setOf("content"), body.keys)
        assertTrue(body.toString().contains("নদীর কথা বলি।"), body.toString())
        assertTrue(body.toString().contains(""""type":"doc""""), body.toString())
    }

    /** The category goes as categoryTags[0], which is what the route reads. */
    @Test
    fun `a category is sent the way the route expects to find it`() = runTest {
        server.enqueue(json(200, """{"savedAt":"x"}"""))

        write.saveDraft("d1", primaryCategory = "society-culture")

        val body = Json.parseToJsonElement(server.takeRequest().body.readUtf8()) as JsonObject
        assertEquals("""{"categoryTags":["society-culture"]}""", body.toString())
    }

    // ---- opening ----

    @Test
    fun `a draft opens into editable blocks`() = runTest {
        server.enqueue(
            json(200, """{"id":"d1","title":"একটি নদীর গল্প","subtitle":null,
                "content":{"type":"doc","content":[{"type":"paragraph","content":[
                    {"type":"text","text":"নদীর কথা বলি।"}]}]},
                "primaryCategory":"society-culture","topicTags":["rivers"],"keywords":[],
                "coverImageUrl":null,"coverImageCredit":null,"coverImageAlt":null,
                "language":"bengali","seriesId":null,"visibility":"public",
                "updatedAt":"2026-09-09T05:11:28.692Z"}"""),
        )

        val draft = assertIs<DraftResult.Found>(write.draft("d1")).draft

        assertEquals("একটি নদীর গল্প", draft.title)
        assertEquals("নদীর কথা বলি।", draft.blocks.single().text)
        assertEquals(BlockKind.PARAGRAPH, draft.blocks.single().kind)
        assertEquals("society-culture", draft.primaryCategory)
        assertEquals(listOf("rivers"), draft.topicTags)
        assertEquals("bengali", draft.language)
    }

    @Test
    fun `someone else's draft is not found, never forbidden`() = runTest {
        server.enqueue(json(404, """{"error":"Draft not found"}"""))

        assertEquals(DraftResult.NotFound, write.draft("d1"))
    }

    // ---- publishing ----

    @Test
    fun `publishing answers with the slug it went out as`() = runTest {
        server.enqueue(json(200, """{"slug":"একটি-নদীর-গল্প"}"""))

        assertEquals("একটি-নদীর-গল্প", assertIs<PublishResult.Published>(write.publish("d1", null)).slug)
    }

    /**
     * Every reason at once. The array IS the checklist — showing one at a time
     * would send a writer round the settings four separate times.
     */
    @Test
    fun `a refusal carries every reason, each with the screen that fixes it`() = runTest {
        server.enqueue(
            json(400, """{"error":"This article is not ready to publish.","issues":[
                {"step":"editor","title":"Title too short","detail":"Titles are 40 to 100 characters."},
                {"step":"category","title":"Choose a category","detail":"Every article needs one."},
                {"step":"topics","title":"Add a topic","detail":"At least one."}]}"""),
        )

        val refused = assertIs<PublishResult.Refused>(write.publish("d1", null))

        assertEquals(3, refused.issues.size)
        assertEquals(listOf("editor", "category", "topics"), refused.issues.map { it.step })
        assertEquals("Titles are 40 to 100 characters.", refused.issues.first().detail)
        assertEquals("This article is not ready to publish.", refused.message)
    }

    @Test
    fun `members-only is sent as the visibility the route reads`() = runTest {
        server.enqueue(json(200, """{"slug":"s"}"""))

        write.publish("d1", "members")

        assertEquals("""{"visibility":"members"}""", server.takeRequest().body.readUtf8())
    }

    @Test
    fun `no server at all is offline, never a refusal`() = runTest {
        val dead = HttpWriteSource("http://127.0.0.1:1")

        assertIs<WriterGate.Offline>(dead.gate())
        assertIs<SaveDraftResult.Offline>(dead.saveDraft("d1", title = "x"))
        assertIs<DraftResult.Offline>(dead.draft("d1"))
        assertIs<PublishResult.Offline>(dead.publish("d1", null))
        assertEquals(emptyList(), dead.drafts())
    }
    // ---- clearing a cover, deleting a draft, uploading an image ----------

    @Test
    fun `a normal save never mentions a key it was not given`() = runTest {
        server.enqueue(json(200, """{"savedAt":"2026-09-09T12:00:00.000Z"}"""))
        write.saveDraft(id = "d1", title = "A river")
        val body = Json.parseToJsonElement(server.takeRequest().body.readUtf8()) as JsonObject
        // The whole reason the endpoint is a partial update: `sent(key)` is
        // hasOwnProperty, so a key present with a null value CLEARS the column.
        assertEquals(setOf("title"), body.keys)
    }

    @Test
    fun `clearing a cover sends the three keys as null, which is how you clear them`() = runTest {
        server.enqueue(json(200, """{"savedAt":"2026-09-09T12:00:00.000Z"}"""))
        write.saveDraft(id = "d1", clearCover = true)
        val body = Json.parseToJsonElement(server.takeRequest().body.readUtf8()) as JsonObject
        assertEquals(setOf("coverImageUrl", "coverImageCredit", "coverImageAlt"), body.keys)
        for (key in body.keys) {
            assertTrue(body[key] is kotlinx.serialization.json.JsonNull, "$key was not null")
        }
    }

    @Test
    fun `a delete that worked is Deleted`() = runTest {
        server.enqueue(json(200, """{"ok":true}"""))
        assertEquals(DeleteDraftResult.Deleted, write.deleteDraft("d1"))
        val request = server.takeRequest()
        assertEquals("DELETE", request.method)
        assertEquals("/api/articles/d1", request.path)
    }

    @Test
    fun `a delete that was refused carries the server's sentence`() = runTest {
        // 404, deliberately, for a post that is not yours — not 403. Either
        // way the sheet stays open and shows what the server said.
        server.enqueue(json(404, """{"error":"Article not found"}"""))
        val result = write.deleteDraft("d1")
        assertIs<DeleteDraftResult.Refused>(result)
        assertEquals("Article not found", result.message)
    }

    @Test
    fun `an image over four megabytes never leaves the phone`() = runTest {
        val result = write.uploadImage(
            articleId = "d1",
            title = "A river",
            bytes = ByteArray(Uploads.MAX_IMAGE_BYTES + 1),
            filename = "big.jpg",
            mimeType = "image/jpeg",
        )
        assertIs<ImageUploadResult.Refused>(result)
        assertEquals(Uploads.TOO_LARGE, result.message)
        // Nothing was sent — that is the point of checking first.
        assertEquals(0, server.requestCount)
    }

    @Test
    fun `an upload sends the four parts the server builds its key from`() = runTest {
        server.enqueue(json(200, """{"url":"https://cdn.bookween.com/a.webp"}"""))
        val result = write.uploadImage(
            articleId = "0198f0aa-0000-7000-8000-000000000001",
            title = "A river",
            bytes = byteArrayOf(1, 2, 3),
            filename = "river.jpg",
            mimeType = "image/jpeg",
        )
        assertIs<ImageUploadResult.Uploaded>(result)
        assertEquals("https://cdn.bookween.com/a.webp", result.url)

        val sent = server.takeRequest().body.readUtf8()
        assertTrue("""name="file"""" in sent && "river.jpg" in sent, sent)
        assertTrue("article-image" in sent, "kind is what names the object")
        assertTrue("0198f0aa-0000-7000-8000-000000000001" in sent, "articleId is missing")
        assertTrue("A river" in sent, "title is missing")
    }

    @Test
    fun `an upload the server refused shows the server's own sentence`() = runTest {
        server.enqueue(json(503, """{"error":"Image uploads aren't configured yet"}"""))
        val result = write.uploadImage("d1", "t", byteArrayOf(1), "a.jpg", "image/jpeg")
        assertIs<ImageUploadResult.Refused>(result)
        assertEquals("Image uploads aren't configured yet", result.message)
    }
}
