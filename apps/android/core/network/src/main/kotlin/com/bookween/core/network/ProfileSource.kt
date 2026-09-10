package com.bookween.core.network

import com.bookween.core.model.ProfileDto
import com.bookween.core.model.TaxonomyEntryDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/** A country or one of its subdivisions, as the `/api/geo` routes list them. */
data class GeoOptionDto(val code: String, val name: String)

sealed interface ProfileResult {
    data class Found(val profile: ProfileDto) : ProfileResult
    data object NotAuthenticated : ProfileResult
    data object NotVerified : ProfileResult
    data class Offline(val cause: String) : ProfileResult
    data class Failed(val reason: String) : ProfileResult
}

sealed interface SaveResult {
    data object Saved : SaveResult

    /**
     * The server refused, with a sentence written for a reader — "Choose
     * between 1 and 6 interests.", "Send a country and a region together."
     * Shown as-is rather than replaced, so one refusal has one explanation.
     */
    data class Rejected(val message: String) : SaveResult
    data object NotAuthenticated : SaveResult
    data class RateLimited(val retryAfterSeconds: Int?) : SaveResult
    data class Offline(val cause: String) : SaveResult
    data class Failed(val reason: String) : SaveResult
}

sealed interface OptionsResult {
    data class Found(val options: List<GeoOptionDto>) : OptionsResult
    data class Offline(val cause: String) : OptionsResult
    data class Failed(val reason: String) : OptionsResult
}

/** The reader's own answers, and the lists the onboarding steps choose from. */
interface ProfileSource {
    suspend fun profile(): ProfileResult

    /**
     * One field at a time, which is the endpoint's own design: every field is
     * independently optional and only what is present is validated and
     * written. That is what lets three separate screens share it without any
     * of them having to resend what the others set.
     */
    suspend fun saveInterests(slugs: List<String>): SaveResult
    suspend fun saveLanguages(ids: List<String>): SaveResult

    /**
     * Country and region TOGETHER, never one at a time.
     *
     * The signature enforces it because the server does: a country with no
     * region is answered "Send a country and a region together." A country
     * alone is not an answer — the question is which part of the country —
     * and half of it would let a reader past the onboarding gate with a
     * location nobody chose.
     */
    suspend fun saveLocation(countryCode: String, regionCode: String): SaveResult

    /** The bio and about text, which the settings screen edits together. */
    suspend fun saveAbout(bio: String, about: String): SaveResult

    /**
     * The writer's own monthly membership price, in US cents — null turns
     * membership off entirely, which is what the site's own toggle sends.
     *
     * The same partial-update PATCH every other answer goes through, and
     * writer-gated on the server: an account with no verified category is
     * refused with "Only verified writers can offer memberships." rather
     * than trusted because a client drew the control.
     */
    suspend fun saveMembershipPrice(cents: Int?): SaveResult

    /**
     * This reader's own profile code, and their writer badge if they have one.
     *
     * One query, two answers, because the header needs both: the code is the
     * only way an app can open its OWN profile — `/api/v1/users/{code}` takes
     * a code and nothing else — and the badge rides along for the same menu.
     */
    suspend fun profileCode(): ProfileCodeResult

    /**
     * A new profile photo.
     *
     * Its own endpoint rather than the article uploader: an avatar is cropped
     * to a square and written to `user.image` in the same request, and the
     * article route deliberately does neither.
     */
    suspend fun uploadAvatar(bytes: ByteArray, filename: String, mimeType: String): AvatarResult

    /**
     * Persists a picture as the account's own, or clears it with null.
     *
     * `POST /api/user/avatar` is STORAGE ONLY — it says so in the route: it
     * writes the file and hands back a URL, and the web then persists that
     * URL through Better-Auth's `updateUser`. The app uploaded and stopped,
     * so choosing a picture on a phone did nothing at all: the file reached
     * R2 and `user.image` never moved. This is the second half.
     */
    suspend fun setAvatar(url: String?): SaveResult

    /**
     * The reader's display name.
     *
     * Better-Auth's column and Better-Auth's endpoint, for the same reason
     * `setAvatar` uses it: `user.name` is not ours to write, and a second
     * writer of it would be a second source of truth.
     */
    suspend fun setName(name: String): SaveResult

    /** Which notification types this reader has switched off. */
    suspend fun mutedNotifications(): List<String>
    suspend fun saveMutedNotifications(types: List<String>): SaveResult

    suspend fun categories(): List<TaxonomyEntryDto>
    suspend fun countries(): OptionsResult
    suspend fun regions(countryCode: String): OptionsResult
}

sealed interface ProfileCodeResult {
    data class Found(val code: String?, val verifiedCategory: String?) : ProfileCodeResult
    data object NotAuthenticated : ProfileCodeResult
    data class Offline(val cause: String) : ProfileCodeResult
    data class Failed(val reason: String) : ProfileCodeResult
}

sealed interface AvatarResult {
    data class Uploaded(val url: String) : AvatarResult
    data object NotAuthenticated : AvatarResult

    /** The server's own sentence: too large, not an image, storage unconfigured. */
    data class Refused(val message: String) : AvatarResult
    data class Offline(val cause: String) : AvatarResult
    data class Failed(val reason: String) : AvatarResult
}

class HttpProfileSource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : ProfileSource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(30, TimeUnit.SECONDS)
        .build()

    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    override suspend fun profile(): ProfileResult = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("/api/user/profile")).execute().use { response ->
                when (response.code) {
                    in 200..299 -> {
                        val root = root(response.body?.string())
                            ?: return@use ProfileResult.Failed("not a profile")
                        ProfileResult.Found(
                            ProfileDto(
                                bio = root.string("bio").orEmpty(),
                                about = root.string("about").orEmpty(),
                                countryCode = root.string("countryCode"),
                                regionCode = root.string("regionCode"),
                                interests = root.strings("interests"),
                                languages = root.strings("languages"),
                                membershipPriceUsdCents = root.int("membershipPriceUsdCents"),
                            ),
                        )
                    }
                    401 -> ProfileResult.NotAuthenticated
                    403 -> ProfileResult.NotVerified
                    else -> ProfileResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            ProfileResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun saveInterests(slugs: List<String>): SaveResult =
        patch { put("interests", buildJsonArray { slugs.forEach { add(it) } }) }

    override suspend fun saveLanguages(ids: List<String>): SaveResult =
        patch { put("languages", buildJsonArray { ids.forEach { add(it) } }) }

    override suspend fun saveLocation(countryCode: String, regionCode: String): SaveResult =
        patch {
            put("countryCode", countryCode)
            put("regionCode", regionCode)
        }

    override suspend fun saveAbout(bio: String, about: String): SaveResult = patch {
        put("bio", bio)
        put("about", about)
    }

    override suspend fun saveMembershipPrice(cents: Int?): SaveResult = patch {
        if (cents == null) put("membershipPriceUsdCents", JsonNull)
        else put("membershipPriceUsdCents", cents)
    }

    override suspend fun profileCode(): ProfileCodeResult = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("/api/user/profile-code")).execute().use { response ->
                when (response.code) {
                    in 200..299 -> {
                        val root = root(response.body?.string())
                            ?: return@use ProfileCodeResult.Failed("not a code")
                        ProfileCodeResult.Found(
                            // Null is a real answer: a profile row that has
                            // not been given a code yet. The caller must not
                            // invent one — there is no own-profile screen to
                            // open without it.
                            code = root.string("code"),
                            verifiedCategory = root.string("verifiedCategory"),
                        )
                    }
                    401 -> ProfileCodeResult.NotAuthenticated
                    else -> ProfileCodeResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            ProfileCodeResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun uploadAvatar(
        bytes: ByteArray,
        filename: String,
        mimeType: String,
    ): AvatarResult = withContext(Dispatchers.IO) {
        if (bytes.size > MAX_AVATAR_BYTES) {
            return@withContext AvatarResult.Refused(AVATAR_TOO_LARGE)
        }
        val body = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart(
                "file",
                filename,
                bytes.toRequestBody(runCatching { mimeType.toMediaType() }.getOrNull()),
            )
            .build()
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/user/avatar")
            .post(body)
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> root(raw)?.string("url")
                        ?.let { AvatarResult.Uploaded(it) }
                        ?: AvatarResult.Failed("no url")
                    401 -> AvatarResult.NotAuthenticated
                    in 400..499, 503 -> AvatarResult.Refused(
                        root(raw)?.string("error") ?: "Couldn't upload that picture — try again.",
                    )
                    else -> AvatarResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            AvatarResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun setAvatar(url: String?): SaveResult = withContext(Dispatchers.IO) {
        // Better-Auth's own endpoint, the same primitive the web calls —
        // not a route of ours, because `user.image` is Better-Auth's column
        // and a second writer of it would be a second source of truth.
        val body = buildJsonObject {
            if (url == null) put("image", JsonNull) else put("image", url)
        }
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/auth/update-user")
            .post(body.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                when (response.code) {
                    in 200..299 -> SaveResult.Saved
                    401 -> SaveResult.NotAuthenticated
                    else -> SaveResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            SaveResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun setName(name: String): SaveResult = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/auth/update-user")
            .post(buildJsonObject { put("name", name) }.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        try {
            client.newCall(request).execute().use { response ->
                when (response.code) {
                    in 200..299 -> SaveResult.Saved
                    401 -> SaveResult.NotAuthenticated
                    else -> SaveResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            SaveResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun mutedNotifications(): List<String> = withContext(Dispatchers.IO) {
        runCatching {
            client.newCall(get("/api/user/notification-settings")).execute().use { response ->
                if (!response.isSuccessful) emptyList()
                else root(response.body?.string())?.strings("muted").orEmpty()
            }
        }.getOrDefault(emptyList())
    }

    override suspend fun saveMutedNotifications(types: List<String>): SaveResult =
        withContext(Dispatchers.IO) {
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/user/notification-settings")
                .patch(
                    buildJsonObject {
                        put("muted", buildJsonArray { types.forEach { add(it) } })
                    }.toString().toRequestBody(JSON_MEDIA),
                )
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
                .build()
            try {
                client.newCall(request).execute().use { response ->
                    when (response.code) {
                        in 200..299 -> SaveResult.Saved
                        401 -> SaveResult.NotAuthenticated
                        429 -> SaveResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                        in 400..499 -> SaveResult.Rejected(
                            root(response.body?.string())?.string("error")
                                ?: "Couldn't save that — try again.",
                        )
                        else -> SaveResult.Failed("HTTP ${response.code}")
                    }
                }
            } catch (e: IOException) {
                SaveResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    override suspend fun categories(): List<TaxonomyEntryDto> = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("/api/taxonomy")).execute().use { response ->
                if (!response.isSuccessful) return@use emptyList()
                val root = root(response.body?.string()) ?: return@use emptyList()
                (root["categories"] as? JsonArray).orEmpty().mapNotNull { element ->
                    val node = element as? JsonObject ?: return@mapNotNull null
                    val slug = node.string("slug") ?: return@mapNotNull null
                    TaxonomyEntryDto(slug = slug, label = node.string("label") ?: slug)
                }
            }
        } catch (_: IOException) {
            emptyList()
        }
    }

    override suspend fun countries(): OptionsResult = options("/api/geo/countries", "countries")

    override suspend fun regions(countryCode: String): OptionsResult =
        options("/api/geo/regions?country=$countryCode", "regions")

    private suspend fun options(path: String, key: String): OptionsResult = withContext(Dispatchers.IO) {
        try {
            client.newCall(get(path)).execute().use { response ->
                if (!response.isSuccessful) return@use OptionsResult.Failed("HTTP ${response.code}")
                val root = root(response.body?.string()) ?: return@use OptionsResult.Failed("not a list")
                OptionsResult.Found(
                    (root[key] as? JsonArray).orEmpty().mapNotNull { element ->
                        val node = element as? JsonObject ?: return@mapNotNull null
                        val code = node.string("code") ?: return@mapNotNull null
                        GeoOptionDto(code = code, name = node.string("name") ?: code)
                    },
                )
            }
        } catch (e: IOException) {
            OptionsResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    private suspend fun patch(body: kotlinx.serialization.json.JsonObjectBuilder.() -> Unit): SaveResult =
        withContext(Dispatchers.IO) {
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/user/profile")
                .patch(buildJsonObject(body).toString().toRequestBody(JSON_MEDIA))
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
                .build()
            try {
                client.newCall(request).execute().use { response ->
                    val raw = response.body?.string()
                    when (response.code) {
                        in 200..299 -> SaveResult.Saved
                        401 -> SaveResult.NotAuthenticated
                        429 -> SaveResult.RateLimited(response.header("Retry-After")?.toIntOrNull())
                        // This endpoint names its refusals in the `error` key,
                        // not `message` — Better-Auth's convention is not this
                        // app's, and reading the wrong one here would leave a
                        // reader staring at a generic apology instead of the
                        // sentence that says what to do.
                        in 400..499 -> SaveResult.Rejected(
                            root(raw)?.string("error") ?: "That could not be saved. Please try again.",
                        )
                        else -> SaveResult.Failed("HTTP ${response.code}")
                    }
                }
            } catch (e: IOException) {
                SaveResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    private fun get(path: String) = Request.Builder()
        .url("${baseUrl.trimEnd('/')}$path")
        .header("Accept", "application/json")
        .apply { token()?.let { header("Authorization", "Bearer $it") } }
        .build()

    private fun root(raw: String?): JsonObject? {
        if (raw.isNullOrBlank()) return null
        return runCatching { json.parseToJsonElement(raw) }.getOrNull() as? JsonObject
    }

    private fun JsonArray?.orEmpty(): JsonArray = this ?: JsonArray(emptyList())

    private fun JsonObject.string(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun JsonObject.int(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull

    private fun JsonObject.strings(key: String): List<String> =
        (this[key] as? JsonArray).orEmpty().mapNotNull {
            (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content
        }

    private companion object {
        val JSON_MEDIA = "application/json".toMediaType()

        /** `MAX_IMAGE_UPLOAD_BYTES`, the one shared cap the uploads share. */
        const val MAX_AVATAR_BYTES = 4 * 1024 * 1024
        const val AVATAR_TOO_LARGE = "Image is too large (max 4MB)"
    }
}
