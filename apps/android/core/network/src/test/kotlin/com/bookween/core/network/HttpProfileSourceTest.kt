package com.bookween.core.network

import com.bookween.core.model.OnboardingGate
import com.bookween.core.model.OnboardingStep
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import kotlin.test.AfterTest
import kotlin.test.BeforeTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs

/**
 * The onboarding endpoints.
 *
 * Every response body here was copied from a run of
 * `apps/web/scripts/verify-onboarding-contract.mjs` against a real server, so
 * these are the server's shapes rather than shapes I found convenient.
 */
class HttpProfileSourceTest {

    private lateinit var server: MockWebServer
    private lateinit var profiles: HttpProfileSource

    @BeforeTest fun start() {
        server = MockWebServer().also { it.start() }
        profiles = HttpProfileSource(
            baseUrl = server.url("/").toString().trimEnd('/'),
            token = { "eVYBD3rJU1" },
        )
    }

    @AfterTest fun stop() = server.shutdown()

    private fun json(code: Int, body: String) = MockResponse()
        .setResponseCode(code)
        .setHeader("Content-Type", "application/json")
        .setBody(body)

    /** Verbatim, from a fresh account on the real server. */
    private val fresh = """
        {"bio":"","about":"","location":"","countryCode":null,"regionCode":null,
         "interests":[],"languages":[],"membershipPriceUsdCents":null}
    """.trimIndent()

    @Test
    fun `a fresh profile reads as nothing answered`() = runTest {
        server.enqueue(json(200, fresh))

        val profile = assertIs<ProfileResult.Found>(profiles.profile()).profile

        assertEquals(emptyList(), profile.interests)
        assertEquals(null, profile.countryCode)
        assertEquals(OnboardingStep.INTERESTS, OnboardingGate.firstMissingStep(profile))
        assertEquals("Bearer eVYBD3rJU1", server.takeRequest().getHeader("Authorization"))
    }

    @Test
    fun `a finished profile reads as nothing missing`() = runTest {
        server.enqueue(
            json(200, """{"bio":"","about":"","location":"Barisal, Bangladesh","countryCode":"BD",
                "regionCode":"A","interests":["society-culture","politics-governance"],
                "languages":["bengali","english"],"membershipPriceUsdCents":null}"""),
        )

        val profile = assertIs<ProfileResult.Found>(profiles.profile()).profile

        assertEquals(listOf("bengali", "english"), profile.languages)
        assertEquals(null, OnboardingGate.firstMissingStep(profile))
    }

    /**
     * The three states the contract insists a client keep apart. A 403 here is
     * an unverified email, not a dead session — signing the reader out for it
     * would strand every account that has not entered its code.
     */
    @Test
    fun `401 and 403 are not the same answer`() = runTest {
        server.enqueue(json(401, """{"error":"Not authenticated"}"""))
        assertEquals(ProfileResult.NotAuthenticated, profiles.profile())

        server.enqueue(json(403, """{"error":"Verify your email"}"""))
        assertEquals(ProfileResult.NotVerified, profiles.profile())
    }

    @Test
    fun `each step PATCHes only its own field`() = runTest {
        server.enqueue(json(200, """{"ok":true}"""))
        profiles.saveInterests(listOf("society-culture", "politics-governance"))
        val interests = server.takeRequest()
        assertEquals("PATCH", interests.method)
        assertEquals("/api/user/profile", interests.path)
        val body = Json.parseToJsonElement(interests.body.readUtf8()) as JsonObject
        assertEquals(setOf("interests"), body.keys)
        assertEquals(
            listOf("society-culture", "politics-governance"),
            body["interests"]!!.jsonArray.map { (it as JsonPrimitive).content },
        )

        server.enqueue(json(200, """{"ok":true}"""))
        profiles.saveLanguages(listOf("bengali"))
        val languages = Json.parseToJsonElement(server.takeRequest().body.readUtf8()) as JsonObject
        assertEquals(setOf("languages"), languages.keys)
    }

    /**
     * The pair rule, enforced by the signature. There is no way to call this
     * with half a location, which is the point: the obvious thing to do with
     * two dropdowns is to save the country as soon as it is chosen, and that
     * is answered "Send a country and a region together."
     */
    @Test
    fun `a location is sent as a pair, always`() = runTest {
        server.enqueue(json(200, """{"ok":true}"""))

        profiles.saveLocation("BD", "A")

        val body = Json.parseToJsonElement(server.takeRequest().body.readUtf8()) as JsonObject
        assertEquals(setOf("countryCode", "regionCode"), body.keys)
    }

    /**
     * This endpoint names its refusals `error`, not `message` — Better-Auth's
     * convention is not this app's. Reading the wrong key leaves a reader
     * looking at a generic apology instead of the sentence telling them what
     * to do.
     */
    @Test
    fun `a refusal is shown in the server's own words, from the error key`() = runTest {
        server.enqueue(json(400, """{"error":"Choose between 1 and 6 interests."}"""))

        val result = profiles.saveInterests(List(7) { "slug-$it" })

        assertEquals("Choose between 1 and 6 interests.", assertIs<SaveResult.Rejected>(result).message)
    }

    @Test
    fun `a save that hits the rate limit is its own answer`() = runTest {
        server.enqueue(MockResponse().setResponseCode(429).setHeader("Retry-After", "60"))

        assertEquals(60, assertIs<SaveResult.RateLimited>(profiles.saveLanguages(listOf("bengali"))).retryAfterSeconds)
    }

    @Test
    fun `the country list and one country's regions both parse`() = runTest {
        server.enqueue(json(200, """{"countries":[{"code":"AF","name":"Afghanistan"},
            {"code":"AX","name":"Åland Islands"},{"code":"BD","name":"Bangladesh"}]}"""))

        val countries = assertIs<OptionsResult.Found>(profiles.countries()).options
        assertEquals(3, countries.size)
        // The one that would be mangled by a wrong charset somewhere.
        assertEquals("Åland Islands", countries[1].name)
        assertEquals("/api/geo/countries", server.takeRequest().path)

        server.enqueue(json(200, """{"regions":[{"code":"A","name":"Barisal"},{"code":"B","name":"Chittagong"}]}"""))
        val regions = assertIs<OptionsResult.Found>(profiles.regions("BD")).options
        assertEquals("Barisal", regions.first().name)
        assertEquals("/api/geo/regions?country=BD", server.takeRequest().path)
    }

    @Test
    fun `the interest chips come from the taxonomy`() = runTest {
        server.enqueue(
            json(200, """{"categories":[{"slug":"society-culture","label":"সমাজ ও সংস্কৃতি"}],"topics":[]}"""),
        )

        val categories = profiles.categories()

        assertEquals("society-culture", categories.single().slug)
        assertEquals("সমাজ ও সংস্কৃতি", categories.single().label)
    }

    @Test
    fun `no server at all is offline, not a refusal`() = runTest {
        val dead = HttpProfileSource(baseUrl = "http://127.0.0.1:1")

        assertIs<ProfileResult.Offline>(dead.profile())
        assertIs<SaveResult.Offline>(dead.saveLanguages(listOf("bengali")))
        assertIs<OptionsResult.Offline>(dead.countries())
        assertEquals(emptyList(), dead.categories())
    }
}
