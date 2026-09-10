package com.bookween.feature.account

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.bookween.core.model.NotificationDto
import com.bookween.core.network.FriendDto
import com.bookween.core.network.FriendRequestDto
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.AccountReadResult
import com.bookween.core.network.AccountSource
import com.bookween.core.network.BookmarkFolderDto
import com.bookween.core.network.BookmarkResult
import com.bookween.core.network.EarningsDto
import com.bookween.core.network.EngagementSource
import com.bookween.core.network.MembershipsDto
import com.bookween.core.network.SavedPostDto
import com.bookween.core.network.SeriesLibraryItemDto
import com.bookween.core.network.FriendsResult
import com.bookween.core.network.NotificationSource
import com.bookween.core.network.NotificationsResult
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.ProfileResult
import com.bookween.core.network.ProfileSource
import com.bookween.core.network.SaveResult
import kotlinx.coroutines.launch

/**
 * Settings.
 *
 * The bio and about text save together on a button; the chips save on the tap,
 * because a chip that needed a second press to mean anything is a chip people
 * think they have set. Both go through the same partial PATCH.
 */
@Composable
fun SettingsRoute(
    profiles: ProfileSource,
    modifier: Modifier = Modifier,
    email: String = "",
    onBack: () -> Unit = {},
    onDevices: () -> Unit = {},
    onSignOut: () -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var state by remember { mutableStateOf(SettingsState(email = email)) }

    LaunchedEffect(Unit) {
        val categories = profiles.categories()
        val muted = profiles.mutedNotifications()
        state = when (val result = profiles.profile()) {
            is ProfileResult.Found -> state.copy(
                bio = result.profile.bio,
                about = result.profile.about,
                interests = result.profile.interests,
                languages = result.profile.languages,
                categories = categories,
                muted = muted,
            )
            ProfileResult.NotAuthenticated -> {
                onSignedOut()
                state
            }
            else -> state.copy(categories = categories, muted = muted)
        }
    }

    fun report(result: SaveResult, onSaved: () -> Unit) {
        state = when (result) {
            SaveResult.Saved -> {
                onSaved()
                state.copy(saving = false, saved = true, error = null)
            }
            // The server's own sentence — "Choose between 1 and 6 interests."
            // — rather than a general apology that says nothing.
            is SaveResult.Rejected -> state.copy(saving = false, error = result.message)
            SaveResult.NotAuthenticated -> {
                onSignedOut()
                state.copy(saving = false)
            }
            is SaveResult.RateLimited ->
                state.copy(saving = false, error = "Too many changes just now — wait a moment.")
            is SaveResult.Offline ->
                state.copy(saving = false, error = "You appear to be offline. Nothing was saved.")
            is SaveResult.Failed -> state.copy(saving = false, error = "Couldn't save that.")
        }
    }

    SettingsScreen(
        state = state,
        modifier = modifier,
        onBack = onBack,
        onBio = { state = state.copy(bio = it, saved = false, error = null) },
        onAbout = { state = state.copy(about = it, saved = false, error = null) },
        onSave = {
            state = state.copy(saving = true, saved = false, error = null)
            scope.launch { report(profiles.saveAbout(state.bio, state.about)) {} }
        },
        onInterest = { slug ->
            val next = if (slug in state.interests) state.interests - slug else state.interests + slug
            // Refused below one, so an empty set is never sent — the reader
            // would get "Choose between 1 and 6 interests." for a tap that
            // looked like it just cleared a chip.
            if (next.isEmpty()) {
                state = state.copy(error = "Keep at least one interest.")
                return@SettingsScreen
            }
            scope.launch {
                report(profiles.saveInterests(next)) { state = state.copy(interests = next) }
            }
        },
        onLanguage = { id ->
            val next = if (id in state.languages) state.languages - id else state.languages + id
            if (next.isEmpty()) {
                state = state.copy(error = "Keep at least one language.")
                return@SettingsScreen
            }
            scope.launch {
                report(profiles.saveLanguages(next)) { state = state.copy(languages = next) }
            }
        },
        onMute = { type ->
            // The switch reads "am I told about this"; the column stores the
            // opposite, so an ON switch is an ABSENT entry.
            val next = if (type in state.muted) state.muted - type else state.muted + type
            scope.launch {
                report(profiles.saveMutedNotifications(next)) { state = state.copy(muted = next) }
            }
        },
        onDevices = onDevices,
        onSignOut = onSignOut,
    )
}

/** Notifications, and the two answers a friend request can be given. */
@Composable
fun NotificationsRoute(
    source: NotificationSource,
    people: PeopleSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onArticle: (String) -> Unit = {},
    onProfile: (String) -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNeedsVerification: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var notifications by remember { mutableStateOf(emptyList<NotificationDto>()) }
    var busyId by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        when (val result = source.notifications()) {
            is NotificationsResult.Found -> notifications = result.notifications
            NotificationsResult.NotAuthenticated -> onSignedOut()
            NotificationsResult.NotVerified -> onNeedsVerification()
            else -> Unit
        }
    }

    fun settle(notification: NotificationDto) {
        // The request is answered, so the buttons go — the row stays as the
        // record it is.
        notifications = notifications.map {
            if (it.id == notification.id) it.copy(friendRequestPending = false, isRead = true) else it
        }
    }

    NotificationsScreen(
        notifications = notifications,
        modifier = modifier,
        busyId = busyId,
        onBack = onBack,
        onReadAll = {
            scope.launch {
                if (source.markAllRead()) {
                    notifications = notifications.map { it.copy(isRead = true) }
                }
            }
        },
        onOpen = { notification ->
            scope.launch {
                if (!notification.isRead && source.markRead(notification.id)) {
                    notifications = notifications.map {
                        if (it.id == notification.id) it.copy(isRead = true) else it
                    }
                }
            }
            // Where a row leads: the article it is about, else the person who
            // did it. A decision notification comes from Bookween and has
            // neither, so it opens nothing rather than opening the reader's
            // own profile.
            val article = notification.articleId
            when {
                article != null -> onArticle(article)
                !notification.isFromBookween && notification.actorCode.isNotEmpty() ->
                    onProfile(notification.actorCode)
                else -> Unit
            }
        },
        onConfirm = { notification ->
            busyId = notification.id
            scope.launch {
                // POST accepts the request pointing at you — the same verb
                // that creates one, because the server has one route.
                if (people.requestFriend(notification.actorId) != null) settle(notification)
                busyId = null
            }
        },
        onDecline = { notification ->
            busyId = notification.id
            scope.launch {
                // pendingOnly, always, from a notification: without it a
                // Decline on a stale row deletes a friendship that has since
                // been accepted. The guard is inside the DELETE's own WHERE
                // clause, so it is atomic.
                if (people.removeFriend(notification.actorId, pendingOnly = true) != null) {
                    settle(notification)
                }
                busyId = null
            }
        },
    )
}

/** Friends, and the requests waiting. */
@Composable
fun FriendsRoute(
    people: PeopleSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onProfile: (String) -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNeedsVerification: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var friends by remember { mutableStateOf(emptyList<FriendDto>()) }
    var incoming by remember { mutableStateOf(emptyList<FriendRequestDto>()) }
    var busyId by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        when (val result = people.friends()) {
            is FriendsResult.Found -> {
                friends = result.friends
                incoming = result.incoming
            }
            FriendsResult.NotAuthenticated -> onSignedOut()
            FriendsResult.NotVerified -> onNeedsVerification()
            else -> Unit
        }
    }

    FriendsScreen(
        friends = friends,
        incoming = incoming,
        modifier = modifier,
        busyId = busyId,
        onBack = onBack,
        onOpen = onProfile,
        onAccept = { request ->
            busyId = request.requesterId
            scope.launch {
                if (people.requestFriend(request.requesterId) == "friends") {
                    // Moved rather than re-fetched: the row the reader just
                    // acted on should not disappear and reappear.
                    incoming = incoming.filterNot { it.requesterId == request.requesterId }
                    friends = friends + FriendDto(
                        id = request.requesterId,
                        name = request.name,
                        initials = request.initials,
                        image = request.image,
                        profileHref = request.profileHref,
                        // A REQUEST carries no badgeSlug — the server does not
                        // send one on that payload — so this row has none
                        // until the list is next fetched. Null is the honest
                        // answer; guessing one from the name would not be.
                        badgeSlug = null,
                        isOnline = false,
                    )
                }
                busyId = null
            }
        },
        onReject = { request ->
            busyId = request.requesterId
            scope.launch {
                if (people.removeFriend(request.requesterId, pendingOnly = true) != null) {
                    incoming = incoming.filterNot { it.requesterId == request.requesterId }
                }
                busyId = null
            }
        },
    )
}

// ---------------------------------------------------------------------------
// The account menu's own screens.
//
// Every one of these opened a BROWSER until now — /bookmarks, /memberships and
// /series are server components reading Postgres directly, and the app had no
// endpoint to build a screen from. The founder's report of 2026-09-09 is what
// these answer: a row that leaves the app is not the mobile web the rule is
// about.
// ---------------------------------------------------------------------------

/** Saved Articles — the reader's bookmarks, their folders and their filing. */
@Composable
fun SavedArticlesRoute(
    account: AccountSource,
    engagement: EngagementSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    onExplore: () -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNeedsVerification: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var posts by remember { mutableStateOf(emptyList<SavedPostDto>()) }
    var folders by remember { mutableStateOf(emptyList<BookmarkFolderDto>()) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        when (val result = account.bookmarks()) {
            is AccountReadResult.Found -> {
                posts = result.value.posts
                folders = result.value.folders
            }
            AccountReadResult.NotAuthenticated -> onSignedOut()
            AccountReadResult.NotVerified -> onNeedsVerification()
            is AccountReadResult.Offline ->
                error = "You appear to be offline. Saved articles could not be loaded."
            else -> error = "Saved articles could not be loaded."
        }
    }

    SavedArticlesScreen(
        posts = posts,
        folders = folders,
        modifier = modifier,
        error = error,
        onBack = onBack,
        onOpen = onOpen,
        onExplore = onExplore,
        onRemove = { post ->
            scope.launch {
                // Pessimistic, like every other engagement in this app: the
                // card leaves the list once the server agreed, so a failed
                // call does not silently un-save an article.
                if (engagement.setBookmarked(post.id, false) is BookmarkResult.Set) {
                    posts = posts.filterNot { it.post.id == post.id }
                } else {
                    error = "That could not be removed — try again."
                }
            }
        },
        onToggleFolder = { postId, folderId ->
            val saved = posts.firstOrNull { it.post.id == postId } ?: return@SavedArticlesScreen
            val next =
                if (saved.folderIds.contains(folderId)) saved.folderIds - folderId
                else saved.folderIds + folderId
            scope.launch {
                when (account.setBookmarkFolders(postId, next)) {
                    is SaveResult.Saved ->
                        posts = posts.map {
                            if (it.post.id == postId) it.copy(folderIds = next) else it
                        }
                    else -> error = "That could not be filed — try again."
                }
            }
        },
        onCreateFolder = { name ->
            scope.launch {
                when (val result = account.createBookmarkFolder(name)) {
                    is AccountReadResult.Found -> folders = folders + result.value
                    else -> error = "That folder could not be created — try again."
                }
            }
        },
    )
}

/** My Memberships — the writers this reader supports. */
@Composable
fun MembershipsRoute(
    account: AccountSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onWriter: (code: String) -> Unit = {},
    onExplore: () -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNeedsVerification: () -> Unit = {},
) {
    var data by remember {
        mutableStateOf(MembershipsDto(0, 0, null, emptyList()))
    }

    LaunchedEffect(Unit) {
        when (val result = account.memberships()) {
            is AccountReadResult.Found -> data = result.value
            AccountReadResult.NotAuthenticated -> onSignedOut()
            AccountReadResult.NotVerified -> onNeedsVerification()
            else -> Unit
        }
    }

    MembershipsScreen(
        data = data,
        modifier = modifier,
        onBack = onBack,
        onExplore = onExplore,
        onOpen = { membership -> membership.writerCode?.let(onWriter) },
    )
}

/** My Series — the writer's own shelf. */
@Composable
fun SeriesRoute(
    account: AccountSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onOpen: (seriesId: String) -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNeedsVerification: () -> Unit = {},
    onNotAWriter: () -> Unit = {},
) {
    var series by remember { mutableStateOf(emptyList<SeriesLibraryItemDto>()) }

    LaunchedEffect(Unit) {
        when (val result = account.series()) {
            is AccountReadResult.Found -> series = result.value
            AccountReadResult.NotAuthenticated -> onSignedOut()
            AccountReadResult.NotVerified -> onNeedsVerification()
            // The site sends a reader who reaches /series to the verification
            // application rather than to an empty shelf. So does this.
            AccountReadResult.NotAWriter -> onNotAWriter()
            else -> Unit
        }
    }

    SeriesLibraryScreen(series = series, modifier = modifier, onBack = onBack, onOpen = { onOpen(it.id) })
}

/** Earnings — the writer's balance, month and ledger. */
@Composable
fun EarningsRoute(
    account: AccountSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onWithdraw: () -> Unit = {},
    onMembers: () -> Unit = {},
    onVerify: () -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNeedsVerification: () -> Unit = {},
) {
    var data by remember {
        mutableStateOf(
            EarningsDto(
                isVerifiedPublisher = true, hasSeenIntro = true,
                availableUsdCents = 0, pendingUsdCents = 0, paidOutUsdCents = 0,
                monthMembershipsUsdCents = 0, monthRewardsUsdCents = 0,
                monthAdjustmentsUsdCents = 0, minWithdrawalUsdCents = 0,
                payoutWindowLabel = "", ledger = emptyList(),
            ),
        )
    }

    LaunchedEffect(Unit) {
        when (val result = account.earnings()) {
            is AccountReadResult.Found -> data = result.value
            AccountReadResult.NotAuthenticated -> onSignedOut()
            AccountReadResult.NotVerified -> onNeedsVerification()
            AccountReadResult.NotAWriter -> data = data.copy(isVerifiedPublisher = false)
            else -> Unit
        }
    }

    EarningsScreen(
        data = data,
        modifier = modifier,
        onBack = onBack,
        onWithdraw = onWithdraw,
        onMembers = onMembers,
        onVerify = onVerify,
    )
}

/** Request a Feature / Report a Problem, posting the ticket the site posts. */
@Composable
fun FeedbackRoute(
    kind: FeedbackKind,
    account: AccountSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onHome: () -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var done by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    FeedbackScreen(
        kind = kind,
        modifier = modifier,
        busy = busy,
        done = done,
        error = error,
        onBack = onBack,
        onHome = onHome,
        onSubmit = { message ->
            busy = true
            error = null
            scope.launch {
                when (val result = account.submitSupportTicket(kind.type, message)) {
                    // The success screen only ever shows once the server
                    // actually accepted the ticket.
                    SaveResult.Saved -> done = true
                    SaveResult.NotAuthenticated -> onSignedOut()
                    is SaveResult.Rejected -> error = result.message
                    is SaveResult.Offline ->
                        error = "You appear to be offline. Nothing was sent."
                    else -> error = "Couldn't submit — try again."
                }
                busy = false
            }
        },
    )
}
