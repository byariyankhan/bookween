package com.bookween.app

import com.bookween.core.model.ProfileDto
import com.bookween.core.model.EditorBlock
import com.bookween.core.model.TaxonomyEntryDto
import com.bookween.core.network.AccountReadResult
import com.bookween.core.network.AccountSource
import com.bookween.core.network.BlockedUserDto
import com.bookween.core.network.BookmarkFolderDto
import com.bookween.core.network.PolicyDto
import com.bookween.core.network.BookmarksDto
import com.bookween.core.network.EarningsDto
import com.bookween.core.network.MembershipsDto
import com.bookween.core.network.SeriesLibraryItemDto
import com.bookween.core.network.ApplyResult
import com.bookween.core.model.MessageIdentity
import com.bookween.core.model.PublicKeyJwk
import com.bookween.core.model.SealedMessage
import com.bookween.core.network.AuthResult
import com.bookween.core.model.CommentSort
import com.bookween.core.network.BookmarkResult
import com.bookween.core.network.CommentsResult
import com.bookween.core.network.ConversationKeysResult
import com.bookween.core.network.EngagementSource
import com.bookween.core.network.ReadStage
import com.bookween.core.network.NotificationSource
import com.bookween.core.network.NotificationsResult
import com.bookween.core.network.PostCommentResult
import com.bookween.core.network.ReactionResult
import com.bookween.core.network.ConversationsResult
import com.bookween.core.network.DevicesResult
import com.bookween.core.network.MessageSource
import com.bookween.core.network.PeerDevicesResult
import com.bookween.core.network.SendResult
import com.bookween.core.network.ThreadResult
import com.bookween.core.session.MessageIdentities
import com.bookween.core.network.CategoriesResult
import com.bookween.core.network.DeleteDraftResult
import com.bookween.core.network.DocumentResult
import com.bookween.core.network.DraftResult
import com.bookween.core.network.DraftSummaryDto
import com.bookween.core.network.ImageUploadResult
import com.bookween.core.network.PublishResult
import com.bookween.core.network.CreateSeriesResult
import com.bookween.core.network.SaveDraftResult
import com.bookween.core.network.SeriesListResult
import com.bookween.core.network.SeriesOptionDto
import com.bookween.core.network.VerificationSource
import com.bookween.core.network.WriteSource
import com.bookween.core.network.WriterGate
import com.bookween.core.network.AuthSource
import com.bookween.core.network.AvatarResult
import com.bookween.core.network.OptionsResult
import com.bookween.core.network.ProfileCodeResult
import com.bookween.core.network.OtpResult
import com.bookween.core.network.ProfileResult
import com.bookween.core.network.FollowingResult
import com.bookween.core.network.FriendsResult
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.ProfileReadResult
import com.bookween.core.network.ProfileSource
import com.bookween.core.network.WritersResult
import com.bookween.core.network.SaveResult
import com.bookween.core.network.SessionDto
import com.bookween.core.network.SessionResult
import com.bookween.core.session.BookweenSession
import com.bookween.core.session.SessionStore

/** A session store that forgets when the test ends, because it is a field. */
class MemoryStore(var held: SessionDto? = null) : SessionStore {
    override fun read() = held
    override fun save(session: SessionDto) { held = session }
    override fun clear() { held = null }
}

/**
 * An auth source that answers the launch check and nothing else.
 *
 * [session] is what `restore()` gets, which is the only call the navigation
 * tests make — everything else returns a failure so a test that strays into
 * it gets an obviously wrong answer rather than a plausible one.
 */
open class FakeAuth(private val session: SessionResult = SessionResult.SignedOut) : AuthSource {
    override suspend fun session(token: String) = session
    override suspend fun signOut(token: String) = true
    override suspend fun signUp(name: String, email: String, password: String, dateOfBirth: String, gender: String) =
        AuthResult.Failed("not stubbed")
    override suspend fun signIn(email: String, password: String) = AuthResult.Failed("not stubbed")
    override suspend fun sendVerificationOtp(email: String) = OtpResult.Failed("not stubbed")
    override suspend fun verifyEmail(email: String, otp: String) = OtpResult.Failed("not stubbed")
    override suspend fun requestPasswordReset(email: String) = OtpResult.Failed("not stubbed")
    override suspend fun checkResetOtp(email: String, otp: String) = OtpResult.Failed("not stubbed")
    override suspend fun resetPassword(email: String, otp: String, password: String) = OtpResult.Failed("not stubbed")
}

/** A profile the onboarding gate reads as finished, unless a test says otherwise. */
open class FakeProfiles(
    private val profile: ProfileDto = ProfileDto(
        bio = "", about = "", countryCode = "BD", regionCode = "A",
        interests = listOf("history"), languages = listOf("bengali"),
    ),
    /** A staff-approved verification, which is what makes an account a writer. */
    private val verifiedCategory: String? = null,
) : ProfileSource {
    override suspend fun profile() = ProfileResult.Found(profile)
    override suspend fun saveInterests(slugs: List<String>) = SaveResult.Saved
    override suspend fun saveLanguages(ids: List<String>) = SaveResult.Saved
    override suspend fun saveLocation(countryCode: String, regionCode: String) = SaveResult.Saved
    override suspend fun saveAbout(bio: String, about: String) = SaveResult.Saved
    override suspend fun saveMembershipPrice(cents: Int?) = SaveResult.Saved
    // No code, which is a real state: the profile screen says so rather than
    // spinning, and these tests never open it.
    override suspend fun profileCode() =
        ProfileCodeResult.Found(code = null, verifiedCategory = verifiedCategory)
    override suspend fun setAvatar(url: String?) = SaveResult.Saved
    override suspend fun setName(name: String) = SaveResult.Saved
    override suspend fun uploadAvatar(bytes: ByteArray, filename: String, mimeType: String) =
        AvatarResult.Failed("not in this test")
    override suspend fun mutedNotifications() = emptyList<String>()
    override suspend fun saveMutedNotifications(types: List<String>) = SaveResult.Saved
    override suspend fun categories() = emptyList<TaxonomyEntryDto>()
    override suspend fun countries() = OptionsResult.Found(emptyList())
    override suspend fun regions(countryCode: String) = OptionsResult.Found(emptyList())
}

fun signedOutSession() = BookweenSession(MemoryStore(), FakeAuth())

fun signedInSession(
    emailVerified: Boolean = true,
    email: String = "ariyanfiles@gmail.com",
): BookweenSession {
    val user = SessionDto(
        token = "eVYBD3rJU1", userId = "u1", name = "আরিয়ান খান",
        email = email, emailVerified = emailVerified, image = null,
    )
    return BookweenSession(MemoryStore(user), FakeAuth(SessionResult.Active(user)))
}

/** A people source that answers empty, so a navigation test reaches its screens. */
open class FakePeople : PeopleSource {
    override suspend fun followingFeed() = FollowingResult.Found(emptyList())
    override suspend fun followedWriters() = WritersResult.Found(emptyList())
    override suspend fun profile(code: String): ProfileReadResult = ProfileReadResult.NotFound
    override suspend fun setFollowing(userId: String, following: Boolean) = true
    override suspend fun friends() = FriendsResult.Found(emptyList(), emptyList())
    override suspend fun requestFriend(userId: String): String? = null
    override suspend fun removeFriend(userId: String, pendingOnly: Boolean): String? = null
    override suspend fun heartbeat() = true
}

/**
 * A write source that refuses everything.
 *
 * The navigation tests never press Write, so the honest answer for all of it
 * is "no" — a fake that pretended to be a verified writer would make a test
 * that strays into Write look like it worked.
 */
open class FakeWrite(private val gate: WriterGate = WriterGate.NotAllowed(null)) : WriteSource {
    override suspend fun gate() = gate
    override suspend fun drafts() = emptyList<DraftSummaryDto>()
    override suspend fun draft(id: String) = DraftResult.NotFound
    override suspend fun saveDraft(
        id: String,
        title: String?,
        subtitle: String?,
        blocks: List<EditorBlock>?,
        primaryCategory: String?,
        topicTags: List<String>?,
        language: String?,
        visibility: String?,
        coverImageUrl: String?,
        coverImageCredit: String?,
        coverImageAlt: String?,
        seriesId: String?,
        keywords: List<String>?,
        clearCover: Boolean,
        clearSeries: Boolean,
    ) = SaveDraftResult.Failed("not in this test")
    override suspend fun series() = SeriesListResult.Found(emptyList<SeriesOptionDto>())
    override suspend fun createSeries(title: String) =
        CreateSeriesResult.Failed("not in this test")
    override suspend fun publish(id: String, visibility: String?) =
        PublishResult.Failed("not in this test")
    override suspend fun deleteDraft(id: String) = DeleteDraftResult.Failed("not in this test")
    override suspend fun uploadImage(
        articleId: String,
        title: String,
        bytes: ByteArray,
        filename: String,
        mimeType: String,
    ) = ImageUploadResult.Failed("not in this test")
}

open class FakeVerification : VerificationSource {
    override suspend fun categories() = CategoriesResult.Found(emptyList())
    override suspend fun uploadDocument(bytes: ByteArray, filename: String, mimeType: String) =
        DocumentResult.Failed("not in this test")
    override suspend fun apply(category: String, notes: String, documentIds: List<String>) =
        ApplyResult.Failed("not in this test")
}

/** A message source that answers nothing. The navigation tests never open a thread. */
open class FakeMessages : MessageSource {
    override suspend fun conversations(deviceId: String?) = ConversationsResult.Found(emptyList())
    override suspend fun thread(conversationId: String, deviceId: String?, after: String?, before: String?) =
        ThreadResult.NotFound
    override suspend fun send(
        conversationId: String,
        senderDeviceId: String?,
        sealed: SealedMessage?,
        plain: String?,
    ) = SendResult.Failed("not in this test")
    override suspend fun conversationKeys(conversationId: String, deviceId: String) =
        ConversationKeysResult.NotFound
    override suspend fun allConversationDevices() = PeerDevicesResult.Found(emptyMap())
    override suspend fun publishKey(deviceId: String, jwk: PublicKeyJwk, label: String?) = false
    override suspend fun markRead(conversationId: String) = false
    override suspend fun setMuted(conversationId: String, muted: Boolean) = false
    override suspend fun respondToRequest(conversationId: String, accept: Boolean) = false
    override suspend fun deleteConversation(conversationId: String) = false
    override suspend fun block(userId: String) = false
    override suspend fun startConversation(userId: String): String? = null
    override suspend fun devices() = DevicesResult.Found(emptyList())
    override suspend fun revokeDevice(deviceId: String) = false
}

/**
 * No message identity.
 *
 * Which is the honest answer in a Robolectric test: there is no
 * AndroidKeyStore off a device, so a real [KeystoreMessageIdentities] would
 * return null here too.
 */
open class FakeIdentities : MessageIdentities {
    override fun identity(userId: String): MessageIdentity? = null
}

/** Engagement that refuses everything. The navigation tests never tap a pill. */
open class FakeEngagement : EngagementSource {
    override suspend fun react(articleId: String, value: String?) = ReactionResult.Failed("not in this test")
    override suspend fun setBookmarked(articleId: String, bookmarked: Boolean) =
        BookmarkResult.Failed("not in this test")
    override suspend fun countView(articleId: String) = Unit
    override suspend fun reportReadProgress(articleId: String, stage: ReadStage) = Unit
    override suspend fun countShare(articleId: String) = Unit
    override suspend fun comments(articleId: String, sort: CommentSort, offset: Int, limit: Int) =
        CommentsResult.Failed("not in this test")
    override suspend fun postComment(articleId: String, body: String, parentId: String?) =
        PostCommentResult.Failed("not in this test")
    override suspend fun likeComment(commentId: String, liked: Boolean) = false
    override suspend fun editComment(commentId: String, body: String) = false
    override suspend fun deleteComment(commentId: String) = false
}

/** Notifications that are always empty. The navigation tests never open the bell. */
open class FakeNotifications : NotificationSource {
    override suspend fun notifications() = NotificationsResult.Found(emptyList())
    override suspend fun markRead(id: String) = false
    override suspend fun markAllRead() = false
}

/**
 * The account menu's screens, answered with nothing.
 *
 * Empty is a real state for every one of them — no bookmarks, no
 * memberships, no series, no ledger — so these tests get the empty screens
 * rather than invented rows, and a screen that started calling one of these
 * without meaning to is visible rather than silently fed data.
 */
open class FakeAccount : AccountSource {
    override suspend fun bookmarks() =
        AccountReadResult.Found(BookmarksDto(emptyList(), emptyList()))
    override suspend fun memberships() =
        AccountReadResult.Found(MembershipsDto(0, 0, null, emptyList()))
    override suspend fun series() =
        AccountReadResult.Found(emptyList<SeriesLibraryItemDto>())
    override suspend fun earnings() = AccountReadResult.Found(
        EarningsDto(
            isVerifiedPublisher = false, hasSeenIntro = true,
            availableUsdCents = 0, pendingUsdCents = 0, paidOutUsdCents = 0,
            monthMembershipsUsdCents = 0, monthRewardsUsdCents = 0,
            monthAdjustmentsUsdCents = 0, minWithdrawalUsdCents = 0,
            payoutWindowLabel = "", ledger = emptyList(),
        ),
    )
    override suspend fun createBookmarkFolder(name: String) =
        AccountReadResult.Found(BookmarkFolderDto("f1", name, isSystem = false))
    override suspend fun setBookmarkFolders(postId: String, folderIds: List<String>) = SaveResult.Saved
    override suspend fun submitSupportTicket(type: String, message: String) = SaveResult.Saved
    override suspend fun policy(key: String): AccountReadResult<PolicyDto> = AccountReadResult.Found(
        PolicyDto(
            key = key, route = "/$key", title = "Terms of Service", updated = "24 August 2026",
            description = "", intro = emptyList(), sections = emptyList(),
            closing = null, related = emptyList(),
        ),
    )
    override suspend fun blocks() = AccountReadResult.Found(emptyList<BlockedUserDto>())
    override suspend fun unblock(userId: String) = SaveResult.Saved
    override suspend fun startEmailChange(newEmail: String, password: String) = SaveResult.Saved
    override suspend fun verifyEmailChange(code: String) = SaveResult.Saved
    override suspend fun changePassword(currentPassword: String, newPassword: String) = SaveResult.Saved
    override suspend fun deleteAccount(password: String) = SaveResult.Saved
}
