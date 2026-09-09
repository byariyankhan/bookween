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
    /**
     * The live relationship, computed server-side: "none", "pending-sent",
     * "pending-received" or "friends".
     *
     * Always "none" with no session and on your own profile. The mutation
     * routes authorize against the same function, so the button and the thing
     * it does cannot disagree about what the relationship is.
     */
    val friendStatus: String,
    /**
     * What this reader says they are interested in, with the taxonomy's LIVE
     * labels — the categories are admin-editable and take effect with no
     * deploy, so a label compiled into this build would be the stale one.
     */
    val interests: List<InterestDto>,
    /**
     * What they have read.
     *
     * Public on purpose, and not a courtesy: the founder's call is that
     * letting friends see and compare encourages reading. Bookmarks are the
     * private half; this is not.
     */
    val readingStats: ReadingStatsDto?,

    // ---- the writer half -------------------------------------------------
    //
    // All empty for a reader, and that is the branch: `isWriter` — a
    // staff-approved verification — is what turns this profile from the
    // reader layout (Add Friend, interests, reading activity) into the
    // writer one (Follow, article stats, five tabs, the membership card).

    /**
     * The writer's own monthly price in US cents, or null when membership is
     * off. Null is a real answer and not a zero — a writer with membership
     * off has no price, and printing "$0.00" would be inventing one.
     */
    val membershipPriceUsdCents: Int?,
    /** The writer's curated books, portfolio pieces or services. */
    val services: List<ServiceItemDto>,
    /**
     * What that tab is CALLED.
     *
     * "Books", "Portfolio" or "Services" by category — unless an admin
     * renamed it for that category from the dashboard, which takes effect
     * with no deploy. So it arrives from the server rather than being mapped
     * in this build.
     */
    val servicesLabel: String,
    val series: List<SeriesSummaryDto>,
    /**
     * The CALLER's membership with this writer: "none" when they have none.
     * The card offers Manage rather than Subscribe when they already do.
     */
    val viewerMembership: String,
    /** Whether money can move at all. No provider, no Subscribe button. */
    val checkoutAvailable: Boolean,

    /**
     * Every published article, both shelves.
     *
     * The Articles and Member-only tabs are this one list split by each
     * card's own `membersOnly`, exactly as the page splits it — so opening
     * the second tab costs no second request.
     */
    val posts: List<PostPreviewDto>,
)

data class ServiceItemDto(
    val id: String,
    val title: String,
    val url: String,
    val coverImageUrl: String?,
)

data class SeriesSummaryDto(
    val id: String,
    val title: String,
    /** Published articles only — a draft sitting in a series is not public. */
    val articleCount: Int,
    /** The newest published article's cover, as the shelf's thumbnail. */
    val coverImageUrl: String?,
    /** "public" or "private". A private series is only ever sent to its owner. */
    val visibility: String,
)

data class InterestDto(val slug: String, val label: String)

/**
 * A reader's activity, exactly as the profile page reports it.
 *
 * `avgMinutes` is NOT measured time on page — nothing in this product measures
 * that. It is the same word-count estimate every card shows as "X min read",
 * averaged over what they have read. An honest number under the app's one
 * definition of reading time; inventing a real duration would not be.
 */
data class ReadingStatsDto(
    val monthArticles: Int,
    val monthAvgMinutes: Double,
    val lifetimeArticles: Int,
    val lifetimeAvgMinutes: Double,
    val readingDaysThisMonth: Int,
)

/** One friend, and one request waiting on an answer. */
data class FriendDto(
    val id: String,
    val name: String,
    val initials: String,
    val image: String?,
    val profileHref: String?,
    val badgeSlug: String?,
    val isOnline: Boolean,
)

data class FriendRequestDto(
    val requesterId: String,
    val name: String,
    val initials: String,
    val image: String?,
    val profileHref: String?,
    /** Real, from accepted friendships on both sides — never a stand-in. */
    val mutualCount: Int,
)

sealed interface FriendsResult {
    data class Found(
        val friends: List<FriendDto>,
        val incoming: List<FriendRequestDto>,
    ) : FriendsResult
    data object NotAuthenticated : FriendsResult
    data object NotVerified : FriendsResult
    data class Offline(val cause: String) : FriendsResult
    data class Failed(val reason: String) : FriendsResult
}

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

    /** This reader's friends, and the requests waiting on them. */
    suspend fun friends(): FriendsResult

    /**
     * Ask to be someone's friend, or accept their asking.
     *
     * One verb for both, because the server has one: POST creates a request
     * or accepts the one already pointing at you, and answers with the state
     * you ended up in. That is the only way a client can know — there is no
     * separate "accept" route to call.
     */
    suspend fun requestFriend(userId: String): String?

    /**
     * Cancel, decline or unfriend — one operation server-side, three words.
     *
     * [pendingOnly] is the guard the contract insists on: without it, a
     * Cancel tapped on a stale notification silently deletes a friendship
     * that has since been accepted. Pass it whenever the tap came from a
     * notification rather than from a live profile.
     */
    suspend fun removeFriend(userId: String, pendingOnly: Boolean = false): String?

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

    override suspend fun friends(): FriendsResult = withContext(Dispatchers.IO) {
        try {
            client.newCall(get("/api/friends")).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> {
                        val root = root(raw) ?: return@use FriendsResult.Failed("not a friend list")
                        FriendsResult.Found(
                            friends = (root["friends"] as? JsonArray).orEmpty().mapNotNull { entry ->
                                val node = entry as? JsonObject ?: return@mapNotNull null
                                val id = node.string("id") ?: return@mapNotNull null
                                FriendDto(
                                    id = id,
                                    name = node.string("name").orEmpty(),
                                    initials = node.string("initials").orEmpty(),
                                    image = node.string("image"),
                                    profileHref = node.string("profileHref"),
                                    badgeSlug = node.string("badgeSlug"),
                                    isOnline = (node["isOnline"] as? JsonPrimitive)?.booleanOrNull ?: false,
                                )
                            },
                            incoming = (root["incoming"] as? JsonArray).orEmpty().mapNotNull { entry ->
                                val node = entry as? JsonObject ?: return@mapNotNull null
                                val id = node.string("requesterId") ?: return@mapNotNull null
                                FriendRequestDto(
                                    requesterId = id,
                                    name = node.string("name").orEmpty(),
                                    initials = node.string("initials").orEmpty(),
                                    image = node.string("image"),
                                    profileHref = node.string("profileHref"),
                                    mutualCount = (node["mutualCount"] as? JsonPrimitive)
                                        ?.intOrNull ?: 0,
                                )
                            },
                        )
                    }
                    401 -> FriendsResult.NotAuthenticated
                    403 -> FriendsResult.NotVerified
                    else -> FriendsResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            FriendsResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    override suspend fun requestFriend(userId: String): String? = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}/api/friends/${encode(userId)}")
            .post("".toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }
            .build()
        runCatching {
            client.newCall(request).execute().use { response ->
                if (!response.isSuccessful) null else root(response.body?.string())?.string("status")
            }
        }.getOrNull()
    }

    override suspend fun removeFriend(userId: String, pendingOnly: Boolean): String? =
        withContext(Dispatchers.IO) {
            val url = StringBuilder("${baseUrl.trimEnd('/')}/api/friends/${encode(userId)}")
                .apply { if (pendingOnly) append("?pendingOnly=1") }
                .toString()
            val request = Request.Builder()
                .url(url)
                .delete()
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
                .build()
            runCatching {
                client.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) null
                    else root(response.body?.string())?.string("status")
                }
            }.getOrNull()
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

    private fun readingStats(node: JsonObject?): ReadingStatsDto? {
        if (node == null) return null
        val month = node["thisMonth"] as? JsonObject
        val lifetime = node["lifetime"] as? JsonObject
        return ReadingStatsDto(
            monthArticles = month?.int("articlesRead") ?: 0,
            monthAvgMinutes = month?.double("avgMinutes") ?: 0.0,
            lifetimeArticles = lifetime?.int("articlesRead") ?: 0,
            lifetimeAvgMinutes = lifetime?.double("avgMinutes") ?: 0.0,
            readingDaysThisMonth = node.int("readingDaysThisMonth") ?: 0,
        )
    }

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
        friendStatus = (root["friendStatus"] as? JsonPrimitive)
            ?.takeIf { it.isString }?.content ?: "none",
        interests = (root["interests"] as? JsonArray).orEmpty().mapNotNull {
            val node = it as? JsonObject ?: return@mapNotNull null
            val slug = node.string("slug") ?: return@mapNotNull null
            InterestDto(slug = slug, label = node.string("label") ?: slug)
        },
        readingStats = readingStats(root["readingStats"] as? JsonObject),
        membershipPriceUsdCents = root.int("membershipPriceUsdCents"),
        services = (root["services"] as? JsonArray).orEmpty().mapNotNull {
            val node = it as? JsonObject ?: return@mapNotNull null
            val id = node.string("id") ?: return@mapNotNull null
            ServiceItemDto(
                id = id,
                title = node.string("title").orEmpty(),
                url = node.string("url").orEmpty(),
                coverImageUrl = node.string("coverImageUrl"),
            )
        },
        servicesLabel = root.string("servicesLabel") ?: "Services",
        series = (root["series"] as? JsonArray).orEmpty().mapNotNull {
            val node = it as? JsonObject ?: return@mapNotNull null
            val id = node.string("id") ?: return@mapNotNull null
            SeriesSummaryDto(
                id = id,
                title = node.string("title").orEmpty(),
                articleCount = node.int("articleCount") ?: 0,
                coverImageUrl = node.string("coverImageUrl"),
                visibility = node.string("visibility") ?: "public",
            )
        },
        viewerMembership = root.string("viewerMembership") ?: "none",
        checkoutAvailable = (root["checkoutAvailable"] as? JsonPrimitive)?.booleanOrNull ?: false,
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

    private fun JsonObject.int(key: String): Int? = (this[key] as? JsonPrimitive)?.intOrNull

    // A double, because an average of word-count estimates is not a whole
    // number and rounding it here would round it differently from the page.
    private fun JsonObject.double(key: String): Double? =
        (this[key] as? JsonPrimitive)?.takeIf { !it.isString }?.content?.toDoubleOrNull()

    // URLEncoder is FORM encoding: "+" for a space is wrong in a path segment.
    private fun encode(value: String) = URLEncoder.encode(value, Charsets.UTF_8).replace("+", "%20")

    private companion object {
        val JSON_MEDIA = "application/json".toMediaType()
    }
}
