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
import com.bookween.core.network.BlockedUserDto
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
import com.bookween.core.network.OptionsResult
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.PolicyDto
import com.bookween.core.network.ProfileResult
import com.bookween.core.network.ProfileSource
import com.bookween.core.network.SaveResult
import kotlinx.coroutines.launch

/**
 * The settings hub.
 *
 * It reads the profile only for the two values the site shows on the right —
 * the languages and how many interests — and holds nothing else. Everything a
 * row leads to owns its own state, which is what let this stop being one
 * screen that edited four unrelated things at once.
 */
@Composable
fun SettingsRoute(
    profiles: ProfileSource,
    modifier: Modifier = Modifier,
    name: String = "",
    email: String = "",
    image: String? = null,
    onBack: () -> Unit = {},
    onEditProfile: () -> Unit = {},
    onAccount: () -> Unit = {},
    onLanguage: () -> Unit = {},
    onInterests: () -> Unit = {},
    onNotifications: () -> Unit = {},
    onBlocked: () -> Unit = {},
    onDataPrivacy: () -> Unit = {},
    onPolicy: (key: String) -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    var state by remember(name, email, image) {
        mutableStateOf(SettingsState(name = name, email = email, image = image))
    }

    LaunchedEffect(Unit) {
        when (val result = profiles.profile()) {
            is ProfileResult.Found -> state = state.copy(
                languages = result.profile.languages,
                interests = result.profile.interests,
            )
            ProfileResult.NotAuthenticated -> onSignedOut()
            // Anything else leaves both rows showing "…" rather than claiming
            // "Not set", which would be a statement about the account rather
            // than about a request that did not answer.
            else -> Unit
        }
    }

    SettingsScreen(
        state = state,
        modifier = modifier,
        onBack = onBack,
        onEditProfile = onEditProfile,
        onAccount = onAccount,
        onLanguage = onLanguage,
        onInterests = onInterests,
        onNotifications = onNotifications,
        onBlocked = onBlocked,
        onDataPrivacy = onDataPrivacy,
        onPolicy = onPolicy,
    )
}

/**
 * Edit Profile.
 *
 * The name goes through Better-Auth's `update-user` and the rest through the
 * profile PATCH, in one press, which is what the site's form does. The name is
 * sent only when it CHANGED: `update-user` revalidates the session on every
 * call, and a screen that rewrote the same name on every save would spend a
 * request saying nothing.
 */
@Composable
fun EditProfileRoute(
    profiles: ProfileSource,
    modifier: Modifier = Modifier,
    name: String = "",
    image: String? = null,
    uploadingPhoto: Boolean = false,
    onBack: () -> Unit = {},
    onPhoto: () -> Unit = {},
    onLocation: () -> Unit = {},
    onNameChanged: (String) -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    val split = remember(name) { splitName(name) }
    var state by remember(name, image) {
        mutableStateOf(
            EditProfileState(firstName = split.first, lastName = split.second, image = image),
        )
    }
    var savedName by remember(name) { mutableStateOf(name.trim()) }

    LaunchedEffect(Unit) {
        when (val result = profiles.profile()) {
            is ProfileResult.Found -> {
                state = state.copy(bio = result.profile.bio, about = result.profile.about)
                // The row shows the PLACE, not the codes: "Dhaka, Bangladesh".
                // The two lists are what turn one into the other, and they are
                // fetched rather than bundled because the site's are.
                val countryCode = result.profile.countryCode
                val regionCode = result.profile.regionCode
                if (countryCode != null) {
                    val country = (profiles.countries() as? OptionsResult.Found)
                        ?.options?.firstOrNull { it.code == countryCode }
                    val region = regionCode?.let { code ->
                        (profiles.regions(countryCode) as? OptionsResult.Found)
                            ?.options?.firstOrNull { it.code == code }
                    }
                    state = state.copy(
                        place = listOfNotNull(region?.name, country?.name)
                            .joinToString(", ")
                            .ifBlank { null },
                    )
                }
            }
            ProfileResult.NotAuthenticated -> onSignedOut()
            else -> Unit
        }
    }

    EditProfileScreen(
        state = state.copy(image = image, uploadingPhoto = uploadingPhoto),
        modifier = modifier,
        onBack = onBack,
        onPhoto = onPhoto,
        onFirstName = { state = state.copy(firstName = it, saved = false, error = null) },
        onLastName = { state = state.copy(lastName = it, saved = false, error = null) },
        onLocation = onLocation,
        onBio = { state = state.copy(bio = it, saved = false, error = null) },
        onAbout = { state = state.copy(about = it, saved = false, error = null) },
        onSave = {
            val fullName = "${state.firstName.trim()} ${state.lastName.trim()}".trim()
            state = state.copy(saving = true, saved = false, error = null)
            scope.launch {
                val named = if (fullName == savedName) SaveResult.Saved else profiles.setName(fullName)
                val written = if (named is SaveResult.Saved) {
                    profiles.saveAbout(state.bio, state.about)
                } else {
                    named
                }
                state = when (written) {
                    SaveResult.Saved -> {
                        if (fullName != savedName) {
                            savedName = fullName
                            onNameChanged(fullName)
                        }
                        state.copy(saving = false, saved = true, error = null)
                    }
                    is SaveResult.Rejected -> state.copy(saving = false, error = written.message)
                    SaveResult.NotAuthenticated -> {
                        onSignedOut()
                        state.copy(saving = false)
                    }
                    is SaveResult.RateLimited ->
                        state.copy(saving = false, error = "Too many changes just now — wait a moment.")
                    is SaveResult.Offline ->
                        state.copy(saving = false, error = "You appear to be offline. Nothing was saved.")
                    is SaveResult.Failed ->
                        state.copy(saving = false, error = "Couldn't update profile — try again.")
                }
            }
        },
    )
}

/** A name as two fields: everything after the first word is the last name. */
internal fun splitName(name: String): Pair<String, String> {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    if (parts.size <= 1) return (parts.firstOrNull() ?: "") to ""
    return parts.first() to parts.drop(1).joinToString(" ")
}

/** Notifications a reader may switch off. */
@Composable
fun NotificationPreferencesRoute(
    profiles: ProfileSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var muted by remember { mutableStateOf(emptyList<String>()) }
    var error by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) { muted = profiles.mutedNotifications() }

    NotificationPreferencesScreen(
        muted = muted,
        modifier = modifier,
        error = error,
        onBack = onBack,
        onMute = { type ->
            // The switch reads "am I told about this"; the column stores the
            // opposite, so an ON switch is an ABSENT entry.
            val next = if (type in muted) muted - type else muted + type
            scope.launch {
                when (val result = profiles.saveMutedNotifications(next)) {
                    SaveResult.Saved -> { muted = next; error = null }
                    SaveResult.NotAuthenticated -> onSignedOut()
                    is SaveResult.Rejected -> error = result.message
                    else -> error = "Couldn't save that — try again."
                }
            }
        },
    )
}

/** Email and password. */
@Composable
fun AccountSecurityRoute(
    account: AccountSource,
    modifier: Modifier = Modifier,
    email: String = "",
    onBack: () -> Unit = {},
    onEmailChanged: () -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var state by remember(email) { mutableStateOf(AccountSecurityState(currentEmail = email)) }

    fun failed(result: SaveResult, fallback: String): String = when (result) {
        is SaveResult.Rejected -> result.message
        is SaveResult.RateLimited -> "Too many attempts just now — wait a moment."
        is SaveResult.Offline -> "You appear to be offline. Nothing was changed."
        else -> fallback
    }

    AccountSecurityScreen(
        state = state,
        modifier = modifier,
        onBack = onBack,
        onNewEmail = { state = state.copy(newEmail = it, emailError = null) },
        onEmailPassword = { state = state.copy(emailPassword = it, emailError = null) },
        onSendCode = {
            state = state.copy(emailBusy = true, emailError = null)
            scope.launch {
                val result = account.startEmailChange(state.newEmail.trim(), state.emailPassword)
                state = when (result) {
                    SaveResult.Saved -> state.copy(
                        emailBusy = false,
                        stage = EmailStage.VERIFY,
                        // The password is not kept around after it is spent.
                        emailPassword = "",
                    )
                    SaveResult.NotAuthenticated -> { onSignedOut(); state.copy(emailBusy = false) }
                    else -> state.copy(
                        emailBusy = false,
                        emailError = failed(result, "Couldn't start the change — try again."),
                    )
                }
            }
        },
        onCode = { state = state.copy(code = it, emailError = null) },
        onVerify = {
            state = state.copy(emailBusy = true, emailError = null)
            scope.launch {
                val result = account.verifyEmailChange(state.code)
                state = when (result) {
                    SaveResult.Saved -> {
                        // The session carries the old address until it is
                        // re-read, and the hub shows it masked on a row.
                        onEmailChanged()
                        state.copy(emailBusy = false, stage = EmailStage.DONE, code = "")
                    }
                    SaveResult.NotAuthenticated -> { onSignedOut(); state.copy(emailBusy = false) }
                    else -> state.copy(
                        emailBusy = false,
                        code = "",
                        emailError = failed(result, "That didn't work — try again."),
                    )
                }
            }
        },
        onUseAnotherAddress = {
            state = state.copy(stage = EmailStage.REQUEST, code = "", emailError = null)
        },
        onCurrentPassword = { state = state.copy(currentPassword = it, passwordError = null) },
        onNewPassword = { state = state.copy(newPassword = it, passwordError = null) },
        onConfirmPassword = { state = state.copy(confirmPassword = it, passwordError = null) },
        onChangePassword = {
            state = state.copy(passwordBusy = true, passwordError = null, passwordChanged = false)
            scope.launch {
                val result = account.changePassword(state.currentPassword, state.newPassword)
                state = when (result) {
                    SaveResult.Saved -> state.copy(
                        passwordBusy = false,
                        passwordChanged = true,
                        currentPassword = "",
                        newPassword = "",
                        confirmPassword = "",
                    )
                    SaveResult.NotAuthenticated -> { onSignedOut(); state.copy(passwordBusy = false) }
                    else -> state.copy(
                        passwordBusy = false,
                        passwordError = failed(
                            result,
                            "Couldn't change the password — check your current password.",
                        ),
                    )
                }
            }
        },
    )
}

/** Blocked users, and the unblock that undoes one. */
@Composable
fun BlockedUsersRoute(
    account: AccountSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onProfile: (code: String) -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNeedsVerification: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var blocked by remember { mutableStateOf(emptyList<BlockedUserDto>()) }
    var busyId by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        when (val result = account.blocks()) {
            is AccountReadResult.Found -> blocked = result.value
            AccountReadResult.NotAuthenticated -> onSignedOut()
            AccountReadResult.NotVerified -> onNeedsVerification()
            is AccountReadResult.Offline ->
                error = "You appear to be offline. The list could not be loaded."
            else -> error = "The list could not be loaded."
        }
        loading = false
    }

    BlockedUsersScreen(
        blocked = blocked,
        modifier = modifier,
        busyId = busyId,
        loading = loading,
        error = error,
        onBack = onBack,
        onOpen = { user -> user.code?.let(onProfile) },
        onUnblock = { user ->
            busyId = user.id
            scope.launch {
                // Pessimistic: the row leaves once the server agreed, so a
                // failed call never shows someone as unblocked who is not.
                when (account.unblock(user.id)) {
                    SaveResult.Saved -> {
                        blocked = blocked.filterNot { it.id == user.id }
                        error = null
                    }
                    SaveResult.NotAuthenticated -> onSignedOut()
                    else -> error = "That could not be undone — try again."
                }
                busyId = null
            }
        },
    )
}

/** Data & Privacy, and the account deletion at the bottom of it. */
@Composable
fun DataPrivacyRoute(
    account: AccountSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onProfile: () -> Unit = {},
    onNotifications: () -> Unit = {},
    onBlocked: () -> Unit = {},
    onBookmarks: () -> Unit = {},
    onDevices: () -> Unit = {},
    onPolicy: (key: String) -> Unit = {},
    onDeleted: () -> Unit = {},
    onSignedOut: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var delete by remember { mutableStateOf(DeleteAccountState()) }

    DataPrivacyScreen(
        delete = delete,
        modifier = modifier,
        onBack = onBack,
        onProfile = onProfile,
        onNotifications = onNotifications,
        onBlocked = onBlocked,
        onBookmarks = onBookmarks,
        onDevices = onDevices,
        onPolicy = onPolicy,
        onPassword = { delete = delete.copy(password = it, error = null) },
        onConfirm = { delete = delete.copy(confirm = it, error = null) },
        onDelete = {
            // The typed DELETE is checked here as well as by the button's own
            // enabled state: a screen that can be driven by a test or by
            // autofill should not be able to delete an account without it.
            if (delete.confirm != "DELETE" || delete.password.isEmpty()) return@DataPrivacyScreen
            delete = delete.copy(busy = true, error = null)
            scope.launch {
                when (val result = account.deleteAccount(delete.password)) {
                    SaveResult.Saved -> onDeleted()
                    SaveResult.NotAuthenticated -> onSignedOut()
                    is SaveResult.Rejected ->
                        delete = delete.copy(busy = false, error = result.message)
                    is SaveResult.Offline ->
                        delete = delete.copy(
                            busy = false,
                            error = "You appear to be offline. Nothing was deleted.",
                        )
                    else -> delete = delete.copy(
                        busy = false,
                        error = "Couldn't delete the account — check your password.",
                    )
                }
            }
        },
    )
}

/**
 * One written policy, by its key or by the last segment of its own route.
 *
 * Public on the server, so this is the one account screen with no signed-out
 * path: a reader can open the Terms before they have an account, and the app
 * must not be stricter about that than the site.
 */
@Composable
fun PolicyRoute(
    key: String,
    account: AccountSource,
    modifier: Modifier = Modifier,
    onBack: () -> Unit = {},
    onRelated: (key: String) -> Unit = {},
) {
    var policy by remember(key) { mutableStateOf<PolicyDto?>(null) }
    var error by remember(key) { mutableStateOf<String?>(null) }

    LaunchedEffect(key) {
        when (val result = account.policy(key)) {
            is AccountReadResult.Found -> policy = result.value
            is AccountReadResult.Offline ->
                error = "You appear to be offline. This policy could not be loaded."
            else -> error = "This policy could not be loaded."
        }
    }

    PolicyScreen(
        policy = policy,
        modifier = modifier,
        error = error,
        onBack = onBack,
        onRelated = onRelated,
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
    var loading by remember { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        when (val result = source.notifications()) {
            is NotificationsResult.Found -> notifications = result.notifications
            NotificationsResult.NotAuthenticated -> onSignedOut()
            NotificationsResult.NotVerified -> onNeedsVerification()
            else -> Unit
        }
        loading = false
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
        loading = loading,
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
    var loading by remember { mutableStateOf(true) }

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
        loading = false
    }

    FriendsScreen(
        friends = friends,
        incoming = incoming,
        modifier = modifier,
        busyId = busyId,
        loading = loading,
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
    var loading by remember { mutableStateOf(true) }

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
        loading = false
    }

    SavedArticlesScreen(
        posts = posts,
        folders = folders,
        modifier = modifier,
        error = error,
        loading = loading,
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
    var loading by remember { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        when (val result = account.memberships()) {
            is AccountReadResult.Found -> data = result.value
            AccountReadResult.NotAuthenticated -> onSignedOut()
            AccountReadResult.NotVerified -> onNeedsVerification()
            else -> Unit
        }
        loading = false
    }

    MembershipsScreen(
        data = data,
        modifier = modifier,
        loading = loading,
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
    var loading by remember { mutableStateOf(true) }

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
        loading = false
    }

    SeriesLibraryScreen(
        series = series,
        modifier = modifier,
        loading = loading,
        onBack = onBack,
        onOpen = { onOpen(it.id) },
    )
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

    var loading by remember { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        when (val result = account.earnings()) {
            is AccountReadResult.Found -> data = result.value
            AccountReadResult.NotAuthenticated -> onSignedOut()
            AccountReadResult.NotVerified -> onNeedsVerification()
            AccountReadResult.NotAWriter -> data = data.copy(isVerifiedPublisher = false)
            else -> Unit
        }
        loading = false
    }

    EarningsScreen(
        data = data,
        modifier = modifier,
        loading = loading,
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
