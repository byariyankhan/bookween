package com.bookween.core.network

import com.bookween.core.model.FeedParser
import com.bookween.core.model.PostPreviewDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.intOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

/** One writer in the followed-writers strip. */
data class FollowedWriterDto(
    val id: String,
    val name: String,
    /** Server-supplied, so a Bengali name initials the same way everywhere. */
    val initials: String,
    /** The avatar tint the server chose for this id. */
    val colour: String,
    val image: String?,
    /** `profile.code`, taken out of the site's `/id/{code}` path. Null when the profile has none. */
    val code: String?,
    val badgeSlug: String?,
    val isOnline: Boolean,
    val unreadPosts: Int,
)

/** A writer or reader's public profile, as `/id/{code}` renders it. */
data class PublicProfileDto(
    val id: String,
    val code: String,
    val name: String,
    val image: String?,
    val bio: String,
    val about: String,
    val location: String?,
    val joinedAt: String?,
    val lastSeenAt: String?,
    val isWriter: Boolean,
    val badge: BadgeDto?,
    val followers: Int,
    val isFollowing: Boolean,
    val posts: List<PostPreviewDto>,
)

data class BadgeDto(val slug: String, val label: String, val meaning: String)

sealed interface FollowingResult {
    data class Found(val posts: List<PostPreviewDto>) : FollowingResult
    data object NotAuthenticated : FollowingResult
    data object NotVerified : FollowingResult
    data class Offline(val cause: String) : FollowingResult
    data class Failed(val reason: String) : FollowingResult
}

sealed interface WritersResult {
    data class Found(val writers: List<FollowedWriterDto>) : WritersResult
    data object NotAuthenticated : WritersResult
    data object NotVerified : WritersResult
    data class Offline(val cause: String) : WritersResult
    data class Failed(val reason: String) : WritersResult
}

sealed interface ProfileReadResult {
    data class Found(val profile: PublicProfileDto) : ProfileReadResult
    data object NotFound : ProfileReadResult
    data object NotVerified : ProfileReadResult
    data class Offline(val cause: String) : ProfileReadResult
    data class Failed(val reason: String) : ProfileReadResult
}

/** The people surface: who a reader follows, what they wrote, and one profile. */
interface PeopleSource {
    suspend fun followingFeed(): FollowingResult
    suspend fun followedWriters(): WritersResult
    suspend fun profile(code: String): ProfileReadResult

    /**
     * Follow, or stop.
     *
     * Pessimistic on purpose — the site changes its label only on a 2xx. An
     * optimistic toggle would show "Following" for a call the server refused,
     * and the refusals here are real: you cannot follow yourself, and a
     * READER cannot be followed at all ("Only writers can be followed").
     */
    suspend fun setFollowing(userId: String, following: Boolean): Boolean

    /**
     * The only writer of `user.lastSeenAt`.
     *
     * Skip it and every Android reader is permanently offline in every other
     * reader's strip — a wrong answer nobody would think to look for.
     */
    suspend fun heartbeat(): Boolean
}

class HttpPeopleSource(
    private val baseUrl: String,
    private val token: () -> String? = { null },
) : PeopleSource {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .callTimeout(30, TimeUnit.SECONDS)
        .build()

    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    override suspend fun followingFeed(): FollowingResult = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("/api/following/feed")).execute().use { response ->
                when (response.code) {
                    in 200..299 -> {
                        val root = root(response.body?.string())
                        FollowingResult.Found(FeedParser.postsFrom(root?.get("posts")))
                    }
                    401 -> FollowingResult.NotAuthenticated
                    403 -> FollowingResult.NotVerified
                    else -> FollowingResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            FollowingResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun followedWriters(): WritersResult = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("/api/user/followed-writers")).execute().use { response ->
                when (response.code) {
                    in 200..299 -> {
                        val root = root(response.body?.string())
                        WritersResult.Found(
                            (root?.get("writers") as? JsonArray).orEmpty().mapNotNull { element ->
                                val node = element as? JsonObject ?: return@mapNotNull null
                                writer(node)
                            },
                        )
                    }
                    401 -> WritersResult.NotAuthenticated
                    403 -> WritersResult.NotVerified
                    else -> WritersResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            WritersResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun profile(code: String): ProfileReadResult = withContext(Dispatchers.IO) {
        try {
            // A Bengali name produces a Bengali profile code, so this is not an
            // edge case: unencoded it is not a URL at all.
            client.newCall(get("/api/v1/users/${encode(code)}")).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> {
                        val root = root(raw) ?: return@use ProfileReadResult.Failed("not a profile")
                        ProfileReadResult.Found(profileFrom(root))
                    }
                    404 -> ProfileReadResult.NotFound
                    403 -> ProfileReadResult.NotVerified
                    else -> ProfileReadResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            ProfileReadResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun setFollowing(userId: String, following: Boolean): Boolean =
        withContext(Dispatchers.IO) {
            val builder = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/follow/${encode(userId)}")
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
            // No body at all, either way — the site sends none.
            val request = if (following) {
                builder.post("".toRequestBody(JSON_MEDIA)).build()
            } else {
                builder.delete().build()
            }
            runCatching { client.newCall(request).execute().use { it.isSuccessful } }.getOrDefault(false)
        }

    override suspend fun heartbeat(): Boolean = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/presence/heartbeat")
            .post("".toRequestBody(JSON_MEDIA))
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        runCatching { client.newCall(request).execute().use { it.isSuccessful } }.getOrDefault(false)
    }

    private fun writer(node: JsonObject) = FollowedWriterDto(
        id = node.string("id").orEmpty(),
        name = node.string("name").orEmpty(),
        initials = node.string("initials").orEmpty(),
        colour = node.string("color").orEmpty(),
        image = node.string("image"),
        // The site sends a web path; what a phone needs out of it is the code.
        code = node.string("profileHref")?.substringAfterLast('/')?.takeIf { it.isNotEmpty() },
        badgeSlug = node.string("badgeSlug"),
        isOnline = (node["isOnline"] as? JsonPrimitive)?.booleanOrNull ?: false,
        unreadPosts = (node["unreadPosts"] as? JsonPrimitive)?.intOrNull ?: 0,
    )

    private fun profileFrom(root: JsonObject) = PublicProfileDto(
        id = root.string("id").orEmpty(),
        code = root.string("code").orEmpty(),
        name = root.string("name").orEmpty(),
        image = root.string("image"),
        bio = root.string("bio").orEmpty(),
        about = root.string("about").orEmpty(),
        location = root.string("location"),
        joinedAt = root.string("joinedAt"),
        lastSeenAt = root.string("lastSeenAt"),
        isWriter = (root["isWriter"] as? JsonPrimitive)?.booleanOrNull ?: false,
        badge = (root["badge"] as? JsonObject)?.let {
            BadgeDto(
                slug = it.string("slug").orEmpty(),
                label = it.string("label").orEmpty(),
                meaning = it.string("meaning").orEmpty(),
            )
        },
        followers = (root["followers"] as? JsonPrimitive)?.intOrNull ?: 0,
        isFollowing = (root["isFollowing"] as? JsonPrimitive)?.booleanOrNull ?: false,
        posts = FeedParser.postsFrom(root["posts"]),
    )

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

    // URLEncoder is FORM encoding: "+" for a space is wrong in a path segment.
    private fun encode(value: String) = URLEncoder.encode(value, Charsets.UTF_8).replace("+", "%20")

    private companion object {
        val JSON_MEDIA = "application/json".toMediaType()
    }
}
