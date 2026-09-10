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
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/** A folder on the bookmarks screen. "All" is a tab the server prepends. */
data class BookmarkFolderDto(val id: String, val name: String, val isSystem: Boolean)

/** A saved article, and the folders the reader filed it in. */
data class SavedPostDto(val post: PostPreviewDto, val folderIds: List<String>)

data class BookmarksDto(val folders: List<BookmarkFolderDto>, val posts: List<SavedPostDto>)

/** One writer this reader supports. */
data class MembershipDto(
    val id: String,
    val writerName: String,
    val writerImage: String?,
    /** Null when that writer has no profile code — the row has nowhere to open. */
    val writerCode: String?,
    val writerBadgeSlug: String?,
    val priceUsdCents: Int,
    val status: String,
    /** The row's second line, worded by the server so both clients say it the same. */
    val meta: String,
)

data class MembershipsDto(
    val activeCount: Int,
    val monthlyTotalUsdCents: Int,
    /** Null when nothing renews. The screen prints an em dash rather than a guess. */
    val nextRenewalAt: String?,
    val memberships: List<MembershipDto>,
)

/** One of the writer's own series, as their shelf lists it. */
data class SeriesLibraryItemDto(
    val id: String,
    val title: String,
    val description: String?,
    /** Drafts included: this is the writer's own shelf, not a visitor's view. */
    val articleCount: Int,
    val visibility: String,
    val updatedAt: String,
)

/** One row of the earnings ledger. */
data class LedgerEntryDto(
    val id: String,
    val kind: String,
    val amountUsdCents: Int,
    val description: String,
    val createdAt: String,
    /** Membership money waits 14 days as a chargeback buffer. */
    val isPending: Boolean,
)

/**
 * What `/api/monetization/summary` answers.
 *
 * `balance` and the rest are absent for an account that is not a verified
 * publisher — the payload says so in `isVerifiedPublisher` and carries
 * nothing else, which is what the site's own gate reads.
 */
data class EarningsDto(
    val isVerifiedPublisher: Boolean,
    val hasSeenIntro: Boolean,
    val availableUsdCents: Int,
    val pendingUsdCents: Int,
    val paidOutUsdCents: Int,
    val monthMembershipsUsdCents: Int,
    val monthRewardsUsdCents: Int,
    val monthAdjustmentsUsdCents: Int,
    val minWithdrawalUsdCents: Int,
    val payoutWindowLabel: String,
    val ledger: List<LedgerEntryDto>,
)

/** Someone this reader has blocked, as `/settings/blocked` lists them. */
data class BlockedUserDto(
    val id: String,
    val name: String,
    val image: String?,
    /** Null when that account never got a profile code — the row has nowhere to open. */
    val code: String?,
    val blockedAt: String,
)

/** One heading of a policy, with whichever of the two shapes it uses. */
data class PolicySectionDto(
    val heading: String,
    val paragraphs: List<String>,
    val bullets: List<String>,
)

/** A policy this one points at, already carrying its title. */
data class PolicyLinkDto(val key: String, val route: String, val title: String)

/**
 * One of the twelve written documents.
 *
 * Fetched, never bundled. The prose lives in `policy-content.ts` and is what
 * the site renders; an APK carrying its own copy would state a policy the
 * site does not the first time either is edited.
 */
data class PolicyDto(
    val key: String,
    val route: String,
    val title: String,
    /** Per document. A client must never substitute one date for all twelve. */
    val updated: String,
    val description: String,
    val intro: List<String>,
    val sections: List<PolicySectionDto>,
    val closing: String?,
    val related: List<PolicyLinkDto>,
)

sealed interface AccountReadResult<out T> {
    data class Found<T>(val value: T) : AccountReadResult<T>
    data object NotAuthenticated : AccountReadResult<Nothing>
    data object NotVerified : AccountReadResult<Nothing>

    /** 403 from a writer gate: the account is fine, it is not a writer. */
    data object NotAWriter : AccountReadResult<Nothing>
    data class Offline(val cause: String) : AccountReadResult<Nothing>
    data class Failed(val reason: String) : AccountReadResult<Nothing>
}

/**
 * The screens behind the account menu.
 *
 * Every one of these had no endpoint until now, which is why the app's menu
 * could only hand the tap to a browser: `/bookmarks`, `/memberships` and
 * `/series` are server components reading Postgres directly. `/monetization`
 * was the exception — `GET /api/monetization/summary` already served the
 * whole dashboard, and this reads that one rather than adding a second.
 */
interface AccountSource {
    suspend fun bookmarks(): AccountReadResult<BookmarksDto>
    suspend fun memberships(): AccountReadResult<MembershipsDto>
    suspend fun series(): AccountReadResult<List<SeriesLibraryItemDto>>
    suspend fun earnings(): AccountReadResult<EarningsDto>

    /** A new bookmark folder — the page's "+ New folder". */
    suspend fun createBookmarkFolder(name: String): AccountReadResult<BookmarkFolderDto>

    /** Which folders one saved article is filed in. The whole set, not a diff. */
    suspend fun setBookmarkFolders(postId: String, folderIds: List<String>): SaveResult

    /**
     * A feature request or a problem report — `POST /api/support-tickets`,
     * the same endpoint the site's form posts to. "feature" or "problem".
     */
    suspend fun submitSupportTicket(type: String, message: String): SaveResult

    /**
     * One policy, by its key OR by the last segment of its own path.
     *
     * The app reaches a policy the way a reader does — from a route — so it
     * asks with "data-controls", not "dataControls", and the endpoint resolves
     * either. Public: the Terms can be read before there is an account.
     */
    suspend fun policy(key: String): AccountReadResult<PolicyDto>

    /** Who this reader has blocked. Never who has blocked them. */
    suspend fun blocks(): AccountReadResult<List<BlockedUserDto>>

    /** Undoes one block — `DELETE /api/users/{id}/block`, as the site's button does. */
    suspend fun unblock(userId: String): SaveResult

    /**
     * Step one of changing the address: the password, and where to send the code.
     *
     * The password is what a stolen session cannot supply; the code proves the
     * new inbox is reachable. Two steps because it is one decision, and the
     * site splits it the same way.
     */
    suspend fun startEmailChange(newEmail: String, password: String): SaveResult

    /** Step two: the code that arrived at the new address. */
    suspend fun verifyEmailChange(code: String): SaveResult

    /**
     * Better-Auth's own `change-password`, with `revokeOtherSessions` — anyone
     * holding a stolen session should not survive a password change.
     */
    suspend fun changePassword(currentPassword: String, newPassword: String): SaveResult

    /** Better-Auth's own `delete-user`. Real, immediate and unrecoverable. */
    suspend fun deleteAccount(password: String): SaveResult
}

class HttpAccountSource(
    private val baseUrl: String,
    private val token: () -> String?,
    private val client: OkHttpClient = OkHttpClient.Builder()
        .callTimeout(20, TimeUnit.SECONDS)
        .build(),
) : AccountSource {
    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    override suspend fun bookmarks(): AccountReadResult<BookmarksDto> =
        read("/api/v1/me/bookmarks") { root ->
            BookmarksDto(
                folders = (root["folders"] as? JsonArray).orEmpty().mapNotNull { entry ->
                    val node = entry as? JsonObject ?: return@mapNotNull null
                    BookmarkFolderDto(
                        id = node.string("id") ?: return@mapNotNull null,
                        name = node.string("name").orEmpty(),
                        isSystem = (node["isSystem"] as? JsonPrimitive)?.booleanOrNull ?: false,
                    )
                },
                // The cards are parsed by the ONE feed parser, so a saved
                // article is the same card here as in the feed.
                posts = (root["posts"] as? JsonArray).orEmpty().mapNotNull { entry ->
                    val node = entry as? JsonObject ?: return@mapNotNull null
                    val post = FeedParser.postsFrom(JsonArray(listOf(node))).firstOrNull()
                        ?: return@mapNotNull null
                    SavedPostDto(
                        post = post,
                        folderIds = (node["folderIds"] as? JsonArray).orEmpty()
                            .mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content },
                    )
                },
            )
        }

    override suspend fun memberships(): AccountReadResult<MembershipsDto> =
        read("/api/v1/me/memberships") { root ->
            MembershipsDto(
                activeCount = root.int("activeCount") ?: 0,
                monthlyTotalUsdCents = root.int("monthlyTotalUsdCents") ?: 0,
                nextRenewalAt = root.string("nextRenewalAt"),
                memberships = (root["memberships"] as? JsonArray).orEmpty().mapNotNull { entry ->
                    val node = entry as? JsonObject ?: return@mapNotNull null
                    MembershipDto(
                        id = node.string("id") ?: return@mapNotNull null,
                        writerName = node.string("writerName").orEmpty(),
                        writerImage = node.string("writerImage"),
                        writerCode = node.string("writerCode"),
                        writerBadgeSlug = node.string("writerBadgeSlug"),
                        priceUsdCents = node.int("priceUsdCents") ?: 0,
                        status = node.string("status") ?: "active",
                        meta = node.string("meta").orEmpty(),
                    )
                },
            )
        }

    override suspend fun series(): AccountReadResult<List<SeriesLibraryItemDto>> =
        read("/api/v1/me/series") { root ->
            (root["series"] as? JsonArray).orEmpty().mapNotNull { entry ->
                val node = entry as? JsonObject ?: return@mapNotNull null
                SeriesLibraryItemDto(
                    id = node.string("id") ?: return@mapNotNull null,
                    title = node.string("title").orEmpty(),
                    description = node.string("description"),
                    articleCount = node.int("articleCount") ?: 0,
                    visibility = node.string("visibility") ?: "public",
                    updatedAt = node.string("updatedAt").orEmpty(),
                )
            }
        }

    override suspend fun earnings(): AccountReadResult<EarningsDto> =
        read("/api/monetization/summary") { root ->
            val access = root["access"] as? JsonObject
            val balance = root["balance"] as? JsonObject
            val month = root["month"] as? JsonObject
            EarningsDto(
                isVerifiedPublisher =
                    (access?.get("isVerifiedPublisher") as? JsonPrimitive)?.booleanOrNull ?: false,
                hasSeenIntro = (access?.get("hasSeenIntro") as? JsonPrimitive)?.booleanOrNull ?: false,
                availableUsdCents = balance?.int("availableUsdCents") ?: 0,
                pendingUsdCents = balance?.int("pendingUsdCents") ?: 0,
                paidOutUsdCents = balance?.int("paidOutUsdCents") ?: 0,
                monthMembershipsUsdCents = month?.int("membershipsUsdCents") ?: 0,
                monthRewardsUsdCents = month?.int("rewardsUsdCents") ?: 0,
                monthAdjustmentsUsdCents = month?.int("adjustmentsUsdCents") ?: 0,
                minWithdrawalUsdCents = root.int("minWithdrawalUsdCents") ?: 0,
                payoutWindowLabel = root.string("payoutWindowLabel").orEmpty(),
                ledger = (root["ledger"] as? JsonArray).orEmpty().mapNotNull { entry ->
                    val node = entry as? JsonObject ?: return@mapNotNull null
                    LedgerEntryDto(
                        id = node.string("id") ?: return@mapNotNull null,
                        kind = node.string("kind").orEmpty(),
                        amountUsdCents = node.int("amountUsdCents") ?: 0,
                        description = node.string("description").orEmpty(),
                        createdAt = node.string("createdAt").orEmpty(),
                        isPending = (node["isPending"] as? JsonPrimitive)?.booleanOrNull ?: false,
                    )
                },
            )
        }

    override suspend fun policy(key: String): AccountReadResult<PolicyDto> =
        read("/api/v1/policies/$key") { root ->
            PolicyDto(
                key = root.string("key").orEmpty(),
                route = root.string("route").orEmpty(),
                title = root.string("title").orEmpty(),
                updated = root.string("updated").orEmpty(),
                description = root.string("description").orEmpty(),
                intro = root.stringsAt("intro"),
                sections = (root["sections"] as? JsonArray).orEmpty().mapNotNull { entry ->
                    val node = entry as? JsonObject ?: return@mapNotNull null
                    PolicySectionDto(
                        heading = node.string("heading").orEmpty(),
                        paragraphs = node.stringsAt("paragraphs"),
                        bullets = node.stringsAt("bullets"),
                    )
                },
                closing = root.string("closing"),
                related = (root["related"] as? JsonArray).orEmpty().mapNotNull { entry ->
                    val node = entry as? JsonObject ?: return@mapNotNull null
                    PolicyLinkDto(
                        key = node.string("key") ?: return@mapNotNull null,
                        route = node.string("route").orEmpty(),
                        title = node.string("title").orEmpty(),
                    )
                },
            )
        }

    override suspend fun blocks(): AccountReadResult<List<BlockedUserDto>> =
        read("/api/v1/me/blocks") { root ->
            (root["blocked"] as? JsonArray).orEmpty().mapNotNull { entry ->
                val node = entry as? JsonObject ?: return@mapNotNull null
                BlockedUserDto(
                    id = node.string("id") ?: return@mapNotNull null,
                    name = node.string("name").orEmpty(),
                    image = node.string("image"),
                    code = node.string("code"),
                    blockedAt = node.string("blockedAt").orEmpty(),
                )
            }
        }

    override suspend fun unblock(userId: String): SaveResult =
        send("/api/users/$userId/block", body = null, method = "DELETE")

    override suspend fun startEmailChange(newEmail: String, password: String): SaveResult =
        send(
            "/api/user/email-change",
            buildJsonObject {
                put("newEmail", newEmail)
                put("password", password)
            },
        )

    override suspend fun verifyEmailChange(code: String): SaveResult =
        send("/api/user/email-change/verify", buildJsonObject { put("code", code) })

    override suspend fun changePassword(currentPassword: String, newPassword: String): SaveResult =
        send(
            // Better-Auth's own endpoint, the same primitive the web calls: the
            // password hash is Better-Auth's, and a route of ours writing it
            // would be a second way in past the one that verifies the old one.
            "/api/auth/change-password",
            buildJsonObject {
                put("currentPassword", currentPassword)
                put("newPassword", newPassword)
                put("revokeOtherSessions", true)
            },
        )

    override suspend fun deleteAccount(password: String): SaveResult =
        send("/api/auth/delete-user", buildJsonObject { put("password", password) })

    override suspend fun createBookmarkFolder(name: String): AccountReadResult<BookmarkFolderDto> =
        withContext(Dispatchers.IO) {
            val body = buildJsonObject { put("name", name) }
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/bookmarks/folders")
                .post(body.toString().toRequestBody(JSON_MEDIA))
                .header("Accept", "application/json")
                .apply { token()?.let { header("Authorization", "Bearer $it") } }
                .build()
            try {
                client.newCall(request).execute().use { response ->
                    val root = root(response.body?.string())
                    when {
                        response.code == 401 -> AccountReadResult.NotAuthenticated
                        response.code !in 200..299 -> AccountReadResult.Failed("HTTP ${response.code}")
                        else -> {
                            val folder = (root?.get("folder") as? JsonObject) ?: root
                            val id = folder?.string("id")
                                ?: return@use AccountReadResult.Failed("no folder id")
                            AccountReadResult.Found(
                                BookmarkFolderDto(id, folder.string("name") ?: name, isSystem = false),
                            )
                        }
                    }
                }
            } catch (e: IOException) {
                AccountReadResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    override suspend fun setBookmarkFolders(postId: String, folderIds: List<String>): SaveResult =
        withContext(Dispatchers.IO) {
            val body = buildJsonObject {
                put(
                    "folderIds",
                    kotlinx.serialization.json.buildJsonArray {
                        folderIds.forEach { add(kotlinx.serialization.json.JsonPrimitive(it)) }
                    },
                )
            }
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/bookmarks/$postId/folders")
                .put(body.toString().toRequestBody(JSON_MEDIA))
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

    override suspend fun submitSupportTicket(type: String, message: String): SaveResult =
        withContext(Dispatchers.IO) {
            val body = buildJsonObject {
                put("type", type)
                put("message", message)
            }
            val request = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/support-tickets")
                .post(body.toString().toRequestBody(JSON_MEDIA))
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
                        in 400..499 -> SaveResult.Rejected(
                            root(raw)?.string("error") ?: "That could not be sent. Please try again.",
                        )
                        else -> SaveResult.Failed("HTTP ${response.code}")
                    }
                }
            } catch (e: IOException) {
                SaveResult.Offline(e.message ?: e::class.simpleName.orEmpty())
            }
        }

    /**
     * One read, one set of refusals.
     *
     * 401 and 403 are told apart because they mean different things to the
     * reader: a 401 is a session that is gone and they sign in again; a 403
     * from the email gate is a session that is fine and an address that is
     * not; and a 403 from the writer gate is neither — the account is simply
     * not a writer, which is a sentence rather than a screen to send them to.
     */
    private fun <T> parseOrFail(raw: String?, parse: (JsonObject) -> T): AccountReadResult<T> {
        val root = root(raw) ?: return AccountReadResult.Failed("not JSON")
        return AccountReadResult.Found(parse(root))
    }

    /**
     * One write, one set of refusals.
     *
     * A 4xx carries a sentence written for a reader — "That password is not
     * right.", "Choose a different address." — and it is shown as-is rather
     * than replaced, so one refusal has one explanation. Better-Auth spells
     * its own under `message`; our routes use `error`.
     */
    private suspend fun send(
        path: String,
        body: JsonObject?,
        method: String = "POST",
    ): SaveResult = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url("${baseUrl.trimEnd('/')}$path")
            .method(method, body?.toString()?.toRequestBody(JSON_MEDIA))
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
                    in 400..499 -> SaveResult.Rejected(
                        root(raw)?.string("error")
                            ?: root(raw)?.string("message")
                            ?: "That could not be done. Please try again.",
                    )
                    else -> SaveResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            SaveResult.Offline(e.message ?: e::class.simpleName.orEmpty())
        }
    }

    private suspend fun <T> read(
        path: String,
        parse: (JsonObject) -> T,
    ): AccountReadResult<T> = withContext(Dispatchers.IO) {
        try {
            client.newCall(get(path)).execute().use { response ->
                val raw = response.body?.string()
                when (response.code) {
                    in 200..299 -> parseOrFail(raw, parse)
                    401 -> AccountReadResult.NotAuthenticated
                    403 -> {
                        // proxy.ts answers the email gate with its own code;
                        // anything else at 403 is the writer gate.
                        val code = root(raw)?.string("code")
                        if (code == "NOT_A_WRITER" ||
                            root(raw)?.string("error")?.contains("writer", ignoreCase = true) == true
                        ) {
                            AccountReadResult.NotAWriter
                        } else {
                            AccountReadResult.NotVerified
                        }
                    }
                    else -> AccountReadResult.Failed("HTTP ${response.code}")
                }
            }
        } catch (e: IOException) {
            AccountReadResult.Offline(e.message ?: e::class.simpleName.orEmpty())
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

    private fun JsonObject.stringsAt(key: String): List<String> =
        (this[key] as? JsonArray).orEmpty()
            .mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content }

    private companion object {
        val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()
    }
}
