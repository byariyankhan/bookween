package com.bookween.feature.people

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.bookween.core.model.PostPreviewDto
import com.bookween.core.network.FollowedWriterDto
import com.bookween.core.network.FollowingResult
import com.bookween.core.network.DeleteDraftResult
import com.bookween.core.network.PeopleSource
import com.bookween.core.network.WriteSource
import com.bookween.core.network.SaveResult
import com.bookween.core.network.ProfileReadResult
import com.bookween.core.network.PublicProfileDto
import com.bookween.core.network.WritersResult
import com.bookween.feature.feed.PostOwnerActions
import kotlinx.coroutines.launch

/**
 * The Following tab.
 *
 * Two reads, and they are separate because their failures are: the strip can
 * be empty while the feed is not (a writer who has published nothing since you
 * followed them), and the feed can be empty while the strip is not. Folding
 * them into one call would make either case look like the other.
 *
 * 401 and 403 are told apart, which is the contract's own insistence: a 401
 * means the session row is gone and the reader signs in again; a 403 means the
 * session is fine and the EMAIL is not, and sending that reader to sign-in
 * would loop them past the one screen that can help.
 */
@Composable
fun FollowingRoute(
    source: PeopleSource,
    modifier: Modifier = Modifier,
    bottomInset: Dp = 0.dp,
    onWriter: (code: String) -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    onFindWriters: () -> Unit = {},
    onSignedOut: () -> Unit = {},
    onNeedsVerification: () -> Unit = {},
) {
    var writers by remember { mutableStateOf(emptyList<FollowedWriterDto>()) }
    var posts by remember { mutableStateOf(emptyList<PostPreviewDto>()) }

    LaunchedEffect(Unit) {
        when (val result = source.followedWriters()) {
            is WritersResult.Found -> writers = result.writers
            WritersResult.NotAuthenticated -> onSignedOut()
            WritersResult.NotVerified -> onNeedsVerification()
            else -> Unit
        }
        when (val result = source.followingFeed()) {
            is FollowingResult.Found -> posts = result.posts
            FollowingResult.NotAuthenticated -> onSignedOut()
            FollowingResult.NotVerified -> onNeedsVerification()
            else -> Unit
        }
    }

    FollowingScreen(
        writers = writers,
        posts = posts,
        bottomInset = bottomInset,
        modifier = modifier,
        // A writer with no profile code has nowhere to go, so tapping does
        // nothing rather than opening a screen that would 404.
        onWriter = { writer -> writer.code?.let(onWriter) },
        onOpen = onOpen,
        onFindWriters = onFindWriters,
    )
}

/**
 * One profile, by the code its `profileHref` carried.
 *
 * The same screen draws a stranger, a friend and the reader themselves — which
 * is what the site does too. What differs is the row of buttons, and every one
 * of them is decided by the SERVER's answer rather than by a guess: the follow
 * state, the friendship state and whether this is your own profile all arrive
 * in the payload.
 */
@Composable
fun ProfileRoute(
    code: String,
    source: PeopleSource,
    modifier: Modifier = Modifier,
    profiles: com.bookween.core.network.ProfileSource? = null,
    /** The reader's own code, so the screen knows when it is looking at itself. */
    myCode: String? = null,
    onBack: () -> Unit = {},
    onOpen: (PostPreviewDto) -> Unit = {},
    /**
     * Tap-to-edit, your own profile only. There is no "Edit profile" button
     * on either layout — the founder's direction is that you tap the thing
     * you want to change, and each of these opens that field's own sheet.
     */
    onPickAvatar: () -> Unit = {},
    onEditLocation: () -> Unit = {},
    onMessage: (userId: String) -> Unit = {},
    onShare: (code: String, name: String) -> Unit = { _, _ -> },
    /** A writer's shelves: a series, and an item in Books/Portfolio/Services. */
    onSeries: (seriesId: String) -> Unit = {},
    onOpenUrl: (url: String) -> Unit = {},
    /**
     * The membership card's button on someone ELSE's profile: Join when the
     * viewer holds nothing, Manage when they already do. Both are pages this
     * app does not have — checkout is Paddle's, and the site states the offer
     * before any card field appears — so both open on the site.
     */
    onMembership: (code: String, join: Boolean) -> Unit = { _, _ -> },
    /** The owner's two ways into /series, a screen this app does not have. */
    onManageSeries: () -> Unit = {},
    /** The owner's add tile: a cover upload this app has no screen for. */
    onAddService: () -> Unit = {},
    /**
     * Whether anyone is signed in.
     *
     * A public profile opens without a session — the site works that way and
     * so does this — but the three actions on it do not. Without this, Follow
     * and Add friend took a visitor's tap, got a 401 and showed "Couldn't
     * change that — try again", which is not what went wrong; Message did
     * nothing at all, because `startConversation` answers null with no
     * session. The site sends them to log in instead, and now so does this.
     */
    signedIn: Boolean = true,
    onSignIn: () -> Unit = {},
    /**
     * Deleting your own article, and opening it in the editor.
     *
     * Handed in rather than reached for: this screen knows a profile, not the
     * write surface. `write` is null on every profile but your own, which is
     * also the only place the kebab is drawn.
     */
    write: WriteSource? = null,
    onEditArticle: (String) -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var profile by remember(code) { mutableStateOf<PublicProfileDto?>(null) }
    var missing by remember(code) { mutableStateOf(false) }
    var following by remember(code) { mutableStateOf(false) }
    var friendStatus by remember(code) { mutableStateOf("none") }
    var busy by remember(code) { mutableStateOf(false) }
    var error by remember(code) { mutableStateOf<String?>(null) }
    // Which of your own fields is open. Null is the ordinary state; there is
    // no Edit button, so this only ever opens by tapping the thing itself.
    var editing by remember(code) { mutableStateOf<ProfileField?>(null) }
    // The writer's own price sheet. Their own profile only — it is the one
    // control on this screen that writes to their account rather than to a
    // relationship, and the site opens it from the same card.
    var pricing by remember(code) { mutableStateOf(false) }
    // "Unfriend {first name}?" — the site asks before it removes, and asks
    // nothing before it cancels a request you sent or declines one you got.
    var unfriending by remember(code) { mutableStateOf(false) }
    // "Delete Article?" — the site asks before it takes an article and every
    // comment on it, and so does this.
    var pendingDelete by remember(code) { mutableStateOf<PostPreviewDto?>(null) }
    var deleting by remember(code) { mutableStateOf(false) }
    var deleteError by remember(code) { mutableStateOf<String?>(null) }

    LaunchedEffect(code) {
        when (val result = source.profile(code)) {
            is ProfileReadResult.Found -> {
                profile = result.profile
                following = result.profile.isFollowing
                friendStatus = result.profile.friendStatus
            }
            ProfileReadResult.NotFound -> missing = true
            else -> Unit
        }
    }

    /**
     * One verb for four states, because the server has one.
     *
     * POST creates a request OR accepts the one pointing at you, and DELETE
     * cancels, declines and unfriends alike. The reply says where you ended
     * up, so nothing about the new state is guessed.
     */
    fun changeFriendship(userId: String) {
        busy = true
        error = null
        scope.launch {
            val next = when (friendStatus) {
                "none" -> source.requestFriend(userId)
                else -> source.removeFriend(userId)
            }
            if (next != null) friendStatus = next
            else error = "Couldn't change that — try again."
            busy = false
            unfriending = false
        }
    }

    val loaded = profile
    when {
        missing -> ProfileMissingScreen(modifier, onBack)
        // Not `Unit`. This screen used to render NOTHING while the profile was
        // in flight — a blank canvas, which reads as a broken app rather than
        // as a wait. Figma 14.03.
        loaded == null -> ProfileSkeleton(modifier)
        else -> ProfileScreen(
            profile = loaded,
            modifier = modifier,
            following = following,
            friendStatus = friendStatus,
            isSelf = myCode != null && myCode == loaded.code,
            busy = busy,
            error = error,
            onBack = onBack,
            onOpen = onOpen,
            onEditPhoto = { editing = ProfileField.PHOTO },
            onEditBio = { editing = ProfileField.BIO },
            onEditLocation = { editing = ProfileField.LOCATION },
            onShare = { onShare(loaded.code, loaded.name) },
            onSeries = { onSeries(it.id) },
            onManageSeries = onManageSeries,
            onService = { onOpenUrl(it.url) },
            onAddService = onAddService,
            // The owner sets their own price here; anyone else is going to
            // Paddle, which happens on the site.
            onMembership = {
                if (myCode != null && myCode == loaded.code) pricing = true
                else if (!signedIn) onSignIn()
                else onMembership(loaded.code, loaded.viewerMembership == "none")
            },
            onMessage = { if (!signedIn) onSignIn() else onMessage(loaded.id) },
            // Your own articles carry the author's menu; nobody else's do.
            owner = if (myCode != null && myCode == loaded.code && write != null) {
                { post ->
                    PostOwnerActions(
                        onEdit = { onEditArticle(post.id) },
                        onDelete = { deleteError = null; pendingDelete = post },
                    )
                }
            } else {
                null
            },
            onFollow = {
                if (!signedIn) return@ProfileScreen onSignIn()
                val wanted = !following
                busy = true
                scope.launch {
                    // Pessimistic: the label moves on a 2xx and not before.
                    if (source.setFollowing(loaded.id, wanted)) following = wanted
                    else error = "Couldn't change that — try again."
                    busy = false
                }
            },
            onFriend = {
                if (!signedIn) return@ProfileScreen onSignIn()
                // Removing a friend is the one answer the site confirms —
                // nothing else on this button destroys a relationship.
                if (friendStatus == "friends") return@ProfileScreen run { unfriending = true }
                changeFriendship(loaded.id)
            },
            onDeclineFriend = { if (!signedIn) onSignIn() else changeFriendship(loaded.id) },
        )
    }

    editing?.let { field ->
        ProfileFieldSheet(
            field = field,
            name = profile?.name.orEmpty(),
            image = profile?.image,
            bio = profile?.bio.orEmpty(),
            busy = busy,
            error = error,
            onDismiss = { editing = null; error = null },
            onPickPhoto = { editing = null; onPickAvatar() },
            onRemovePhoto = {
                busy = true
                scope.launch {
                    // Better-Auth's own column, cleared through Better-Auth's
                    // own endpoint — the same primitive the web uses.
                    when (profiles?.setAvatar(null)) {
                        is SaveResult.Saved -> {
                            profile = profile?.copy(image = null)
                            editing = null
                        }
                        null -> error = "Couldn't remove that — try again."
                        else -> error = "Couldn't remove that — try again."
                    }
                    busy = false
                }
            },
            onSaveBio = { text ->
                busy = true
                scope.launch {
                    // "" clears it server-side; the endpoint is a partial
                    // update, so `about` is left exactly as it was.
                    when (profiles?.saveAbout(text, profile?.about.orEmpty())) {
                        is SaveResult.Saved -> {
                            profile = profile?.copy(bio = text)
                            editing = null
                        }
                        null -> error = "Couldn't save that — try again."
                        else -> error = "Couldn't save that — try again."
                    }
                    busy = false
                }
            },
            onEditLocation = { editing = null; onEditLocation() },
        )
    }

    // The writer's own price, saved through the same partial-update PATCH the
    // rest of this screen writes with. Writer-gated on the server, so an
    // unverified account is refused there rather than trusted here.
    if (pricing) {
        MembershipPriceSheet(
            priceUsdCents = profile?.membershipPriceUsdCents,
            busy = busy,
            error = error,
            onDismiss = { pricing = false; error = null },
            onSave = { cents ->
                busy = true
                error = null
                scope.launch {
                    when (val result = profiles?.saveMembershipPrice(cents)) {
                        is SaveResult.Saved -> {
                            profile = profile?.copy(membershipPriceUsdCents = cents)
                            pricing = false
                        }
                        // The endpoint names its own refusal — the price
                        // range, or "Only verified writers can offer
                        // memberships." — and that sentence says what to do.
                        is SaveResult.Rejected -> error = result.message
                        else -> error = "Couldn't save — try again."
                    }
                    busy = false
                }
            },
        )
    }

    if (unfriending) {
        profile?.let { them ->
            UnfriendSheet(
                name = them.name,
                busy = busy,
                onDismiss = { unfriending = false },
                onConfirm = { changeFriendship(them.id) },
            )
        }
    }

    pendingDelete?.let { target ->
        DeleteArticleSheet(
            deleting = deleting,
            error = deleteError,
            onCancel = { if (!deleting) pendingDelete = null },
            onConfirm = {
                val source = write ?: return@DeleteArticleSheet
                deleting = true
                deleteError = null
                scope.launch {
                    when (val result = source.deleteArticle(target.id)) {
                        DeleteDraftResult.Deleted -> {
                            // The card goes without a reload: the row is gone
                            // and a list that still shows it is lying.
                            profile = profile?.let { p ->
                                p.copy(posts = p.posts.filterNot { it.id == target.id })
                            }
                            pendingDelete = null
                        }
                        // The sheet stays open and says what the server said.
                        is DeleteDraftResult.Refused -> deleteError = result.message
                        DeleteDraftResult.NotAuthenticated -> deleteError = SIGNED_OUT
                        is DeleteDraftResult.Offline -> deleteError = DELETE_OFFLINE
                        is DeleteDraftResult.Failed -> deleteError = DELETE_FAILED
                    }
                    deleting = false
                }
            },
        )
    }
}

/** What a failed article delete says, in the site's own words where it has them. */
private const val SIGNED_OUT = "Not deleted — you are signed out."
private const val DELETE_OFFLINE = "Couldn't delete the article. Try again."
private const val DELETE_FAILED = "Couldn't delete the article. Try again."
